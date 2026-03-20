'use client'

import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { Task } from '@/app/projects/[id]/ProjectBoardClient'

interface Column {
  id: string
  name: string
  order: number
}

const STATUS_OPTIONS = [
  { value: 'INBOX', label: 'Inbox' },
  { value: 'TO_ANALYZE', label: 'Da analizzare' },
  { value: 'TODO', label: 'Da fare' },
  { value: 'IN_PROGRESS', label: 'In corso' },
  { value: 'WAITING_EXTERNAL', label: 'In attesa (esterno)' },
  { value: 'WAITING_INTERNAL', label: 'In attesa (interno)' },
  { value: 'TO_DOCUMENT', label: 'Da documentare' },
  { value: 'TO_CONFIRM', label: 'Da confermare' },
  { value: 'COMPLETED', label: 'Completato' },
  { value: 'ARCHIVED', label: 'Archiviato' },
]

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: '🔵 Bassa' },
  { value: 'MEDIUM', label: '🟡 Media' },
  { value: 'HIGH', label: '🟠 Alta' },
  { value: 'URGENT', label: '🔴 Urgente' },
]

interface TaskDetailModalProps {
  task: Task
  columns: Column[]
  onClose: () => void
  onUpdated: () => void
}

export function TaskDetailModal({ task, columns, onClose, onUpdated }: TaskDetailModalProps) {
  const [form, setForm] = useState({
    title: task.title,
    description: task.description || '',
    status: task.status,
    priority: task.priority,
    columnId: task.columnId,
    dueDate: task.dueDate ? task.dueDate.split('T')[0] : '',
  })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [activeTab, setActiveTab] = useState<'details' | 'history'>('details')

  const { data: history = [] } = useQuery({
    queryKey: ['task-history', task.id],
    queryFn: () => fetch(`/api/tasks/${task.id}/history`).then((r) => r.json()),
    enabled: activeTab === 'history',
  })

  const update = useMutation({
    mutationFn: (data: typeof form) =>
      fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then((r) => r.json()),
    onSuccess: onUpdated,
  })

  const softDelete = useMutation({
    mutationFn: () => fetch(`/api/tasks/${task.id}`, { method: 'DELETE' }).then((r) => r.json()),
    onSuccess: onUpdated,
  })

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            {task.aiGenerated && (
              <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full font-medium">
                🤖 Generato da AI
              </span>
            )}
            <h2 className="font-semibold text-gray-900">Dettaglio Task</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 py-2 border-b border-gray-100">
          <button
            onClick={() => setActiveTab('details')}
            className={`text-sm px-3 py-1.5 rounded-lg font-medium ${activeTab === 'details' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            Dettagli
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`text-sm px-3 py-1.5 rounded-lg font-medium ${activeTab === 'history' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            📜 Storico
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'details' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Titolo</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descrizione</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {task.contextNote && (
                <div className="bg-indigo-50 rounded-lg p-3">
                  <p className="text-xs font-semibold text-indigo-700 mb-1">💡 Contesto di creazione</p>
                  <p className="text-sm text-indigo-800">{task.contextNote}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Stato</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Priorità</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Colonna</label>
                  <select
                    value={form.columnId}
                    onChange={(e) => setForm({ ...form, columnId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {columns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Scadenza</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {history.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">Nessuna modifica registrata</p>
              ) : (
                history.map((entry: {
                  id: string
                  changeType: string
                  actorType: string
                  reason?: string
                  oldValue?: Record<string, unknown>
                  newValue?: Record<string, unknown>
                  createdAt: string
                  actor?: { name?: string }
                }) => (
                  <div key={entry.id} className="flex gap-3 text-sm">
                    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs">
                      {entry.actorType === 'AI' ? '🤖' : '👤'}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-700">{formatChangeType(entry.changeType)}</span>
                        <span className="text-xs text-gray-400">
                          {new Date(entry.createdAt).toLocaleDateString('it-IT', {
                            day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
                          })}
                        </span>
                      </div>
                      {entry.reason && <p className="text-xs text-gray-500 mt-0.5">{entry.reason}</p>}
                      {entry.oldValue && entry.newValue && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {JSON.stringify(entry.oldValue)} → {JSON.stringify(entry.newValue)}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200">
          <div>
            {showDeleteConfirm ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-red-600">Sei sicuro? (soft delete)</span>
                <button
                  onClick={() => softDelete.mutate()}
                  className="text-sm bg-red-100 text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-200"
                >
                  Sì, rimuovi
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="text-sm text-gray-500 px-3 py-1.5 rounded-lg hover:bg-gray-100"
                >
                  Annulla
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="text-sm text-red-400 hover:text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50"
              >
                🗑 Rimuovi (soft delete)
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="text-sm text-gray-500 px-4 py-2 rounded-lg hover:bg-gray-100">
              Chiudi
            </button>
            <button
              onClick={() => update.mutate(form)}
              disabled={update.isPending}
              className="text-sm bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium"
            >
              {update.isPending ? 'Salvataggio...' : 'Salva Modifiche'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function formatChangeType(type: string): string {
  const map: Record<string, string> = {
    created: 'Task creato',
    title_change: 'Titolo modificato',
    status_change: 'Stato modificato',
    description_change: 'Descrizione modificata',
    priority_change: 'Priorità modificata',
    columnId_change: 'Colonna modificata',
    soft_deleted: 'Task rimosso (soft delete)',
    archived: 'Task archiviato',
    note_added: 'Nota aggiunta',
    column_change: 'Colonna modificata',
  }
  return map[type] || type
}
