'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

interface Task {
  id: string
  title: string
  status: string
  columnId: string
}

interface Column {
  id: string
  name: string
  order: number
}

interface Suggestion {
  id: string
  suggestionType: string
  targetType?: string
  targetId?: string
  proposedPayload: Record<string, unknown>
  motivation: string
  textEvidence?: string
  confidenceScore: number
  isSensitive: boolean
  status: string
  createdAt: string
  eventLog?: {
    originalContent: string
    sourceType: string
    createdAt: string
  }
}

const SUGGESTION_TYPE_LABELS: Record<string, string> = {
  CREATE_TASK: '➕ Crea nuovo task',
  UPDATE_TASK_STATUS: '🔄 Aggiorna stato task',
  UPDATE_TASK_TITLE: '✏️ Modifica titolo task',
  UPDATE_TASK_DESCRIPTION: '📝 Aggiorna descrizione',
  UPDATE_TASK_PRIORITY: '⚡ Cambia priorità',
  COMPLETE_TASK: '✅ Segna come completato',
  ARCHIVE_TASK: '📦 Archivia task',
  DELETE_TASK: '🗑 Rimuovi task',
  MERGE_TASKS: '🔀 Unisci task',
  MOVE_TASK_COLUMN: '↔️ Sposta colonna',
  ADD_NOTE: '📌 Aggiungi nota',
  ADD_TAG: '🏷 Aggiungi tag',
  CREATE_COLUMN: '📋 Crea nuova colonna',
  UPDATE_PROJECT_STATUS: '🏗 Aggiorna stato progetto',
}

interface SuggestionsPanelProps {
  projectId: string
  tasks: Task[]
  columns: Column[]
  onApplied: () => void
}

export function SuggestionsPanel({ projectId, tasks, columns, onApplied }: SuggestionsPanelProps) {
  const qc = useQueryClient()
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({})
  const [showRejectForm, setShowRejectForm] = useState<string | null>(null)

  const { data: suggestions = [], isLoading } = useQuery<Suggestion[]>({
    queryKey: ['suggestions', projectId, 'PENDING'],
    queryFn: () => fetch(`/api/projects/${projectId}/suggestions?status=PENDING`).then((r) => r.json()),
  })

  const reviewSuggestion = useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: 'approve' | 'reject'; note?: string }) =>
      fetch(`/api/suggestions/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note }),
      }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suggestions', projectId] })
      setShowRejectForm(null)
      onApplied()
    },
  })

  const pending = suggestions.filter((s) => s.status === 'PENDING')
  const sensitive = pending.filter((s) => s.isSensitive)
  const nonSensitive = pending.filter((s) => !s.isSensitive)

  if (isLoading) {
    return <div className="p-6 text-center text-gray-400">Caricamento suggerimenti...</div>
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h2 className="text-lg font-semibold">Suggerimenti AI</h2>
        <p className="text-sm text-gray-500 mt-1">
          Rivedi e approva le proposte dell&apos;assistente. Le azioni sensibili richiedono la tua conferma esplicita.
        </p>
      </div>

      {pending.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">✨</div>
          <p className="text-gray-500">Nessun suggerimento in attesa</p>
          <p className="text-gray-400 text-sm mt-1">
            Inserisci un aggiornamento nel pannello a destra per ricevere suggerimenti dall&apos;AI
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Sensitive suggestions need explicit confirmation */}
          {sensitive.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 bg-red-400 rounded-full" />
                <h3 className="text-sm font-semibold text-red-700 uppercase tracking-wide">
                  ⚠️ Azioni sensibili — conferma obbligatoria
                </h3>
              </div>
              <div className="space-y-3">
                {sensitive.map((s) => (
                  <SuggestionCard
                    key={s.id}
                    suggestion={s}
                    tasks={tasks}
                    columns={columns}
                    isSensitiveSection
                    onApprove={() => reviewSuggestion.mutate({ id: s.id, action: 'approve' })}
                    onReject={(note) => reviewSuggestion.mutate({ id: s.id, action: 'reject', note })}
                    showRejectForm={showRejectForm === s.id}
                    rejectNote={rejectNote[s.id] || ''}
                    onSetRejectForm={() => setShowRejectForm(s.id === showRejectForm ? null : s.id)}
                    onRejectNoteChange={(v) => setRejectNote({ ...rejectNote, [s.id]: v })}
                    isPending={reviewSuggestion.isPending}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Non-sensitive suggestions */}
          {nonSensitive.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 bg-green-400 rounded-full" />
                <h3 className="text-sm font-semibold text-green-700 uppercase tracking-wide">
                  Azioni non critiche
                </h3>
              </div>
              <div className="space-y-3">
                {nonSensitive.map((s) => (
                  <SuggestionCard
                    key={s.id}
                    suggestion={s}
                    tasks={tasks}
                    columns={columns}
                    onApprove={() => reviewSuggestion.mutate({ id: s.id, action: 'approve' })}
                    onReject={(note) => reviewSuggestion.mutate({ id: s.id, action: 'reject', note })}
                    showRejectForm={showRejectForm === s.id}
                    rejectNote={rejectNote[s.id] || ''}
                    onSetRejectForm={() => setShowRejectForm(s.id === showRejectForm ? null : s.id)}
                    onRejectNoteChange={(v) => setRejectNote({ ...rejectNote, [s.id]: v })}
                    isPending={reviewSuggestion.isPending}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

interface SuggestionCardProps {
  suggestion: Suggestion
  tasks: Task[]
  columns: Column[]
  isSensitiveSection?: boolean
  onApprove: () => void
  onReject: (note?: string) => void
  showRejectForm: boolean
  rejectNote: string
  onSetRejectForm: () => void
  onRejectNoteChange: (v: string) => void
  isPending: boolean
}

function SuggestionCard({
  suggestion: s,
  tasks,
  columns,
  isSensitiveSection,
  onApprove,
  onReject,
  showRejectForm,
  rejectNote,
  onSetRejectForm,
  onRejectNoteChange,
  isPending,
}: SuggestionCardProps) {
  const targetTask = s.targetId ? tasks.find((t) => t.id === s.targetId) : null
  const targetColumn = s.proposedPayload?.columnId
    ? columns.find((c) => c.id === s.proposedPayload.columnId)
    : null

  const confidencePct = Math.round(s.confidenceScore * 100)
  const confidenceColor =
    confidencePct >= 80 ? 'text-green-600 bg-green-100' :
    confidencePct >= 60 ? 'text-yellow-600 bg-yellow-100' :
    'text-red-600 bg-red-100'

  return (
    <div className={`bg-white rounded-xl border p-4 ${isSensitiveSection ? 'border-red-200' : 'border-gray-200'}`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <span className={`text-sm font-semibold ${isSensitiveSection ? 'text-red-700' : 'text-gray-800'}`}>
            {SUGGESTION_TYPE_LABELS[s.suggestionType] || s.suggestionType}
          </span>
          {targetTask && (
            <p className="text-xs text-gray-500 mt-0.5">
              Task: &quot;{targetTask.title}&quot;
            </p>
          )}
          {targetColumn && (
            <p className="text-xs text-gray-500 mt-0.5">
              Verso colonna: &quot;{targetColumn.name}&quot;
            </p>
          )}
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${confidenceColor}`}>
          {confidencePct}% confidenza
        </span>
      </div>

      {/* Payload preview */}
      {s.proposedPayload && Object.keys(s.proposedPayload).length > 0 && (
        <div className="bg-gray-50 rounded-lg p-2.5 mb-3">
          <p className="text-xs text-gray-500 font-medium mb-1">Modifica proposta:</p>
          {Object.entries(s.proposedPayload).map(([k, v]) => (
            <p key={k} className="text-xs text-gray-700">
              <span className="font-medium">{k}:</span>{' '}
              {typeof v === 'string' ? `"${v}"` : JSON.stringify(v)}
            </p>
          ))}
        </div>
      )}

      {/* Motivation */}
      <div className="mb-3">
        <p className="text-xs text-gray-500 font-medium mb-1">Motivazione:</p>
        <p className="text-sm text-gray-700">{s.motivation}</p>
      </div>

      {/* Text evidence */}
      {s.textEvidence && (
        <div className="bg-indigo-50 border-l-2 border-indigo-400 pl-3 py-2 rounded-r-lg mb-3">
          <p className="text-xs text-indigo-600 font-medium mb-0.5">Evidenza dal testo:</p>
          <p className="text-sm text-indigo-800 italic">&quot;{s.textEvidence}&quot;</p>
        </div>
      )}

      {/* Source event */}
      {s.eventLog && (
        <p className="text-xs text-gray-400 mb-3">
          Da aggiornamento {s.eventLog.sourceType === 'VOICE' ? 'vocale' : 'testuale'} del{' '}
          {new Date(s.eventLog.createdAt).toLocaleDateString('it-IT')}
        </p>
      )}

      {/* Sensitive warning */}
      {isSensitiveSection && (
        <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">
          <p className="text-xs text-red-700 font-medium">
            ⚠️ Questa azione è irreversibile o significativa. Verifica prima di confermare.
          </p>
        </div>
      )}

      {/* Actions */}
      {!showRejectForm ? (
        <div className="flex gap-2">
          <button
            onClick={onApprove}
            disabled={isPending}
            className={`flex-1 text-sm font-medium py-2 rounded-lg transition-colors disabled:opacity-50 ${
              isSensitiveSection
                ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                : 'bg-green-50 text-green-700 hover:bg-green-100 border border-green-200'
            }`}
          >
            ✓ {isSensitiveSection ? 'Confermo, applica' : 'Approva'}
          </button>
          <button
            onClick={onSetRejectForm}
            disabled={isPending}
            className="flex-1 text-sm font-medium py-2 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200 transition-colors"
          >
            ✗ Rifiuta
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <textarea
            value={rejectNote}
            onChange={(e) => onRejectNoteChange(e.target.value)}
            placeholder="Motivo del rifiuto (opzionale)..."
            rows={2}
            className="w-full text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-400 resize-none"
          />
          <div className="flex gap-2">
            <button
              onClick={() => onReject(rejectNote)}
              disabled={isPending}
              className="flex-1 text-sm font-medium py-2 rounded-lg bg-gray-700 text-white hover:bg-gray-800 disabled:opacity-50"
            >
              Conferma rifiuto
            </button>
            <button
              onClick={onSetRejectForm}
              className="text-sm px-4 py-2 rounded-lg text-gray-500 hover:bg-gray-100"
            >
              Annulla
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
