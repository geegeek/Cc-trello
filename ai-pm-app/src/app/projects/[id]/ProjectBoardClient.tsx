'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { KanbanBoard } from '@/components/board/KanbanBoard'
import { SuggestionsPanel } from '@/components/suggestions/SuggestionsPanel'
import { EventInputPanel } from '@/components/EventInputPanel'
import { TaskDetailModal } from '@/components/board/TaskDetailModal'

interface Project {
  id: string
  name: string
  client?: string
  description?: string
  status: string
  phase?: string
  columns: Column[]
  tasks: Task[]
  _count: { aiSuggestions: number; eventLogs: number }
}

interface Column {
  id: string
  name: string
  order: number
  columnType: string
  color?: string
}

export interface Task {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  columnId: string
  column: Column
  tags: string[]
  contextNote?: string
  aiGenerated: boolean
  pendingConfirm: boolean
  confidenceScore?: number
  createdBy: string
  dueDate?: string
  softDeleted?: boolean
  owner?: { id: string; name?: string; image?: string }
  updatedAt: string
}

type Tab = 'board' | 'suggestions' | 'history'

export function ProjectBoardClient({ projectId, userId }: { projectId: string; userId: string }) {
  const qc = useQueryClient()
  const [activeTab, setActiveTab] = useState<Tab>('board')
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: ['project', projectId],
    queryFn: () => fetch(`/api/projects/${projectId}`).then((r) => r.json()),
  })

  const { data: suggestions = [] } = useQuery({
    queryKey: ['suggestions', projectId],
    queryFn: () => fetch(`/api/projects/${projectId}/suggestions?status=PENDING`).then((r) => r.json()),
  })

  const pendingCount = suggestions.length

  if (isLoading || !project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-400">Caricamento progetto...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/projects" className="text-gray-400 hover:text-gray-600 text-sm">
              ← Progetti
            </Link>
            <span className="text-gray-300">/</span>
            <div>
              <h1 className="text-lg font-bold text-gray-900">{project.name}</h1>
              {project.client && (
                <p className="text-xs text-gray-500">{project.client}</p>
              )}
            </div>
            {project.phase && (
              <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium">
                {project.phase}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-xs text-gray-400 mr-2">{project._count.eventLogs} aggiornamenti</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-3">
          {[
            { key: 'board', label: '📋 Board' },
            {
              key: 'suggestions',
              label: `🤖 Suggerimenti AI${pendingCount > 0 ? ` (${pendingCount})` : ''}`,
            },
            { key: 'history', label: '📜 Storico' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as Tab)}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
                activeTab === tab.key
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
              }`}
            >
              {tab.label}
              {tab.key === 'suggestions' && pendingCount > 0 && (
                <span className="ml-1 bg-amber-400 text-white text-xs w-4 h-4 rounded-full inline-flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-auto">
          {activeTab === 'board' && (
            <KanbanBoard
              project={project}
              onTaskClick={setSelectedTask}
              onRefresh={() => qc.invalidateQueries({ queryKey: ['project', projectId] })}
            />
          )}
          {activeTab === 'suggestions' && (
            <SuggestionsPanel
              projectId={projectId}
              tasks={project.tasks}
              columns={project.columns}
              onApplied={() => {
                qc.invalidateQueries({ queryKey: ['project', projectId] })
                qc.invalidateQueries({ queryKey: ['suggestions', projectId] })
              }}
            />
          )}
          {activeTab === 'history' && (
            <EventHistoryPanel projectId={projectId} />
          )}
        </div>

        {/* Right panel: Input AI */}
        <div className="w-80 border-l border-gray-200 bg-white flex-shrink-0 overflow-y-auto">
          <EventInputPanel
            projectId={projectId}
            onAnalysisComplete={() => {
              qc.invalidateQueries({ queryKey: ['suggestions', projectId] })
              qc.invalidateQueries({ queryKey: ['project', projectId] })
            }}
          />
        </div>
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          columns={project.columns}
          onClose={() => setSelectedTask(null)}
          onUpdated={() => {
            setSelectedTask(null)
            qc.invalidateQueries({ queryKey: ['project', projectId] })
          }}
        />
      )}
    </div>
  )
}

function EventHistoryPanel({ projectId }: { projectId: string }) {
  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', projectId],
    queryFn: () => fetch(`/api/projects/${projectId}/events`).then((r) => r.json()),
  })

  if (isLoading) return <div className="p-6 text-gray-400">Caricamento...</div>

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h2 className="text-lg font-semibold mb-4">Storico Aggiornamenti</h2>
      {events.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <div className="text-4xl mb-3">📜</div>
          <p>Nessun aggiornamento ancora</p>
          <p className="text-sm mt-1">Gli aggiornamenti testuali e vocali appariranno qui</p>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event: {
            id: string
            sourceType: string
            createdAt: string
            originalContent: string
            aiSummary?: string
            aiSuggestions: { id: string; suggestionType: string; status: string; confidenceScore: number }[]
          }) => (
            <div key={event.id} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                    {event.sourceType === 'VOICE' ? '🎤 Voce' : event.sourceType === 'TEXT' ? '✏️ Testo' : '📧 Email'}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(event.createdAt).toLocaleDateString('it-IT', {
                      day: '2-digit', month: '2-digit', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                </div>
                {event.aiSuggestions.length > 0 && (
                  <span className="text-xs text-indigo-600">
                    🤖 {event.aiSuggestions.length} suggeriment{event.aiSuggestions.length === 1 ? 'o' : 'i'}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{event.originalContent}</p>
              {event.aiSummary && (
                <div className="mt-3 p-3 bg-indigo-50 rounded-lg">
                  <p className="text-xs font-medium text-indigo-700 mb-1">Analisi AI</p>
                  <p className="text-sm text-indigo-800">{event.aiSummary}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
