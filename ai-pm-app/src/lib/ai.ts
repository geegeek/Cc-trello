/* eslint-disable @typescript-eslint/no-explicit-any */
import Anthropic from '@anthropic-ai/sdk'
import { prisma } from './prisma'
import { SuggestionType } from '@/generated/prisma/client'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export interface AISuggestionPayload {
  suggestionType: SuggestionType
  targetType?: string
  targetId?: string
  proposedPayload: Record<string, unknown>
  motivation: string
  textEvidence?: string
  confidenceScore: number
  isSensitive: boolean
}

const SENSITIVE_TYPES = new Set<SuggestionType>([
  'COMPLETE_TASK',
  'ARCHIVE_TASK',
  'DELETE_TASK',
  'MERGE_TASKS',
  'UPDATE_TASK_TITLE',
  'UPDATE_PROJECT_STATUS',
])

export async function analyzeProjectInput(
  projectId: string,
  inputText: string,
  sourceType: 'VOICE' | 'TEXT' | 'EMAIL' | 'MANUAL' = 'TEXT'
) {
  // Load project context
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      columns: { orderBy: { order: 'asc' } },
      tasks: {
        where: { softDeleted: false },
        include: { column: true },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      },
      eventLogs: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  })

  if (!project) throw new Error('Project not found')

  // Build context for AI
  const tasksSummary = project.tasks
    .map(
      (t) =>
        `- [${t.id}] "${t.title}" | Stato: ${t.status} | Colonna: ${t.column.name} | Priorità: ${t.priority}${t.description ? ` | Desc: ${t.description.slice(0, 100)}` : ''}`
    )
    .join('\n')

  const columnsSummary = project.columns
    .map((c) => `- [${c.id}] "${c.name}" (ordine: ${c.order})`)
    .join('\n')

  const recentEvents = project.eventLogs
    .map(
      (e) =>
        `[${e.createdAt.toISOString()}] ${e.sourceType}: ${e.normalizedTranscript || e.originalContent.slice(0, 200)}`
    )
    .join('\n')

  const systemPrompt = `Sei un assistente AI di project management prudente e preciso.
Il tuo ruolo è analizzare gli aggiornamenti forniti dall'utente e proporre azioni utili,
sempre con motivazioni chiare e livelli di confidenza onesti.

PRINCIPIO FONDAMENTALE: NON suggerire mai azioni distruttive o irreversibili a meno che
l'evidenza nel testo sia estremamente chiara e inequivocabile.

Falsi positivi da evitare:
- Non segnare un task come completato per frasi ambigue
- Non suggerire la cancellazione o archiviazione senza evidenza esplicita
- Non interpretare in modo aggressivo testo vago

Per ogni suggerimento fornisci:
- tipo di azione (da lista enum)
- motivazione chiara con riferimento al testo
- evidenza testuale (citazione diretta dall'input)
- confidenceScore (0.0-1.0, sii conservativo)
- se l'azione è "sensibile" (richiede conferma utente)

Azioni SENSIBILI (isSensitive: true):
- COMPLETE_TASK, ARCHIVE_TASK, DELETE_TASK, MERGE_TASKS, UPDATE_TASK_TITLE, UPDATE_PROJECT_STATUS

Azioni NON sensibili (possono essere automatiche, ma loggade):
- CREATE_TASK, ADD_NOTE, ADD_TAG, UPDATE_TASK_PRIORITY, MOVE_TASK_COLUMN (solo suggerimento)

Tipi azione disponibili:
CREATE_TASK, UPDATE_TASK_STATUS, UPDATE_TASK_TITLE, UPDATE_TASK_DESCRIPTION,
UPDATE_TASK_PRIORITY, COMPLETE_TASK, ARCHIVE_TASK, DELETE_TASK, MERGE_TASKS,
MOVE_TASK_COLUMN, ADD_NOTE, ADD_TAG, CREATE_COLUMN, UPDATE_PROJECT_STATUS

Rispondi SOLO con JSON valido nel formato:
{
  "summary": "breve riassunto di cosa hai capito dall'input",
  "suggestions": [
    {
      "suggestionType": "TIPO_AZIONE",
      "targetType": "task|project|column|null",
      "targetId": "id_esistente_o_null",
      "proposedPayload": { /* dati specifici per l'azione */ },
      "motivation": "spiegazione dettagliata del perché",
      "textEvidence": "citazione dal testo che giustifica la proposta",
      "confidenceScore": 0.85,
      "isSensitive": false
    }
  ]
}`

  const userPrompt = `Progetto: "${project.name}"${project.client ? ` (Cliente: ${project.client})` : ''}
${project.description ? `Descrizione: ${project.description}` : ''}
Fase corrente: ${project.phase || 'non specificata'}

COLONNE BOARD:
${columnsSummary}

TASK ATTUALI:
${tasksSummary || 'Nessun task ancora'}

EVENTI RECENTI:
${recentEvents || 'Nessun evento recente'}

---
NUOVO AGGIORNAMENTO (tipo: ${sourceType}):
${inputText}

Analizza questo aggiornamento nel contesto del progetto e proponi le azioni appropriate.`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2000,
    messages: [
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    system: systemPrompt,
  })

  const content = response.content[0]
  if (content.type !== 'text') throw new Error('Unexpected AI response type')

  let parsed: { summary: string; suggestions: AISuggestionPayload[] }
  try {
    // Extract JSON from response (handle potential markdown code blocks)
    const jsonMatch = content.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON found in response')
    parsed = JSON.parse(jsonMatch[0])
  } catch {
    throw new Error(`Failed to parse AI response: ${content.text}`)
  }

  // Save event log
  const eventLog = await prisma.eventLog.create({
    data: {
      projectId,
      sourceType,
      originalContent: inputText,
      normalizedTranscript: inputText,
      aiSummary: parsed.summary,
      processed: true,
    },
  })

  // Save suggestions
  const suggestions = []
  for (const s of parsed.suggestions) {
    const isSensitive = SENSITIVE_TYPES.has(s.suggestionType) || s.isSensitive

    const suggestion = await prisma.aISuggestion.create({
      data: {
        projectId,
        eventLogId: eventLog.id,
        suggestionType: s.suggestionType,
        targetType: s.targetType || null,
        targetId: s.targetId || null,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        proposedPayload: s.proposedPayload as any,
        motivation: s.motivation,
        textEvidence: s.textEvidence || null,
        confidenceScore: Math.min(1, Math.max(0, s.confidenceScore)),
        isSensitive,
        status: 'PENDING',
      },
    })
    suggestions.push(suggestion)
  }

  return { eventLog, suggestions, summary: parsed.summary }
}

export async function applySuggestion(suggestionId: string, userId: string) {
  const suggestion = await prisma.aISuggestion.findUnique({
    where: { id: suggestionId },
    include: { project: true },
  })

  if (!suggestion) throw new Error('Suggestion not found')
  if (suggestion.status !== 'PENDING') throw new Error('Suggestion already reviewed')

  const payload = suggestion.proposedPayload as Record<string, unknown>

  switch (suggestion.suggestionType) {
    case 'CREATE_TASK': {
      // Find the target column or use first column
      const column = suggestion.targetId
        ? await prisma.boardColumn.findUnique({ where: { id: suggestion.targetId } })
        : await prisma.boardColumn.findFirst({
            where: { projectId: suggestion.projectId },
            orderBy: { order: 'asc' },
          })

      if (!column) throw new Error('No column available')

      const task = await prisma.task.create({
        data: {
          projectId: suggestion.projectId,
          columnId: column.id,
          title: (payload.title as string) || 'Nuovo Task',
          description: (payload.description as string) || null,
          status: (payload.status as string || 'INBOX') as 'INBOX',
          priority: (payload.priority as string || 'MEDIUM') as 'MEDIUM',
          createdBy: 'ai',
          contextNote: suggestion.motivation,
          sourceEventId: suggestion.eventLogId || undefined,
          aiGenerated: true,
          tags: (payload.tags as string[]) || [],
        },
      })

      await prisma.taskHistory.create({
        data: {
          taskId: task.id,
          changeType: 'created',
          newValue: { title: task.title, status: task.status } as any,
          reason: `Task creato da suggerimento AI: ${suggestion.motivation}`,
          actorType: 'USER',
          actorId: userId,
        },
      })

      break
    }

    case 'COMPLETE_TASK': {
      if (!suggestion.targetId) throw new Error('No target task')
      const task = await prisma.task.findUnique({ where: { id: suggestion.targetId } })
      if (!task) throw new Error('Task not found')

      await prisma.task.update({
        where: { id: suggestion.targetId },
        data: { status: 'COMPLETED', updatedBy: userId },
      })

      await prisma.taskHistory.create({
        data: {
          taskId: suggestion.targetId,
          changeType: 'status_change',
          oldValue: { status: task.status } as any,
          newValue: { status: 'COMPLETED' } as any,
          reason: `Completato su approvazione AI: ${suggestion.motivation}`,
          actorType: 'USER',
          actorId: userId,
        },
      })

      break
    }

    case 'MOVE_TASK_COLUMN': {
      if (!suggestion.targetId) throw new Error('No target task')
      const task = await prisma.task.findUnique({ where: { id: suggestion.targetId } })
      if (!task) throw new Error('Task not found')

      const newColumnId = payload.columnId as string
      await prisma.task.update({
        where: { id: suggestion.targetId },
        data: { columnId: newColumnId, updatedBy: userId },
      })

      await prisma.taskHistory.create({
        data: {
          taskId: suggestion.targetId,
          changeType: 'column_change',
          oldValue: { columnId: task.columnId } as any,
          newValue: { columnId: newColumnId } as any,
          reason: `Spostato su approvazione AI: ${suggestion.motivation}`,
          actorType: 'USER',
          actorId: userId,
        },
      })

      break
    }

    case 'UPDATE_TASK_STATUS': {
      if (!suggestion.targetId) throw new Error('No target task')
      const task = await prisma.task.findUnique({ where: { id: suggestion.targetId } })
      if (!task) throw new Error('Task not found')

      const newStatus = payload.status as string
      await prisma.task.update({
        where: { id: suggestion.targetId },
        data: { status: newStatus as 'INBOX', updatedBy: userId },
      })

      await prisma.taskHistory.create({
        data: {
          taskId: suggestion.targetId,
          changeType: 'status_change',
          oldValue: { status: task.status } as any,
          newValue: { status: newStatus } as any,
          reason: `Stato aggiornato su approvazione AI: ${suggestion.motivation}`,
          actorType: 'USER',
          actorId: userId,
        },
      })

      break
    }

    case 'UPDATE_TASK_DESCRIPTION': {
      if (!suggestion.targetId) throw new Error('No target task')
      const task = await prisma.task.findUnique({ where: { id: suggestion.targetId } })
      if (!task) throw new Error('Task not found')

      await prisma.task.update({
        where: { id: suggestion.targetId },
        data: { description: payload.description as string, updatedBy: userId },
      })

      await prisma.taskHistory.create({
        data: {
          taskId: suggestion.targetId,
          changeType: 'description_change',
          oldValue: { description: task.description } as any,
          newValue: { description: payload.description } as any,
          reason: `Descrizione aggiornata su approvazione AI: ${suggestion.motivation}`,
          actorType: 'USER',
          actorId: userId,
        },
      })

      break
    }

    case 'ARCHIVE_TASK': {
      if (!suggestion.targetId) throw new Error('No target task')
      const task = await prisma.task.findUnique({ where: { id: suggestion.targetId } })
      if (!task) throw new Error('Task not found')

      await prisma.task.update({
        where: { id: suggestion.targetId },
        data: { status: 'ARCHIVED', softDeleted: true, updatedBy: userId },
      })

      await prisma.taskHistory.create({
        data: {
          taskId: suggestion.targetId,
          changeType: 'archived',
          oldValue: { status: task.status } as any,
          newValue: { status: 'ARCHIVED', softDeleted: true } as any,
          reason: `Archiviato su approvazione AI: ${suggestion.motivation}`,
          actorType: 'USER',
          actorId: userId,
        },
      })

      break
    }

    case 'ADD_NOTE': {
      if (suggestion.targetId) {
        const task = await prisma.task.findUnique({ where: { id: suggestion.targetId } })
        if (task) {
          const note = payload.note as string
          const newDescription = task.description
            ? `${task.description}\n\n---\n📝 Nota AI (${new Date().toLocaleDateString('it-IT')}): ${note}`
            : `📝 Nota AI (${new Date().toLocaleDateString('it-IT')}): ${note}`

          await prisma.task.update({
            where: { id: suggestion.targetId },
            data: { description: newDescription, updatedBy: userId },
          })

          await prisma.taskHistory.create({
            data: {
              taskId: suggestion.targetId,
              changeType: 'note_added',
              newValue: { note } as any,
              reason: `Nota aggiunta da AI: ${suggestion.motivation}`,
              actorType: 'USER',
              actorId: userId,
            },
          })
        }
      }
      break
    }

    default:
      // For other types, just mark as approved without specific action
      break
  }

  // Mark suggestion as approved
  await prisma.aISuggestion.update({
    where: { id: suggestionId },
    data: {
      status: 'APPROVED',
      reviewedAt: new Date(),
      reviewedById: userId,
    },
  })

  return { success: true }
}
