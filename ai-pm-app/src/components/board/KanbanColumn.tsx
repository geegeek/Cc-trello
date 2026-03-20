'use client'

import { useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useMutation } from '@tanstack/react-query'
import { TaskCard } from './TaskCard'
import type { Task } from '@/app/projects/[id]/ProjectBoardClient'

interface Column {
  id: string
  name: string
  order: number
  columnType: string
  color?: string
}

const COLUMN_COLORS: Record<string, string> = {
  INBOX: 'bg-gray-100 text-gray-600',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  WAITING: 'bg-yellow-100 text-yellow-700',
  DONE: 'bg-green-100 text-green-700',
  ARCHIVED: 'bg-gray-100 text-gray-500',
  CUSTOM: 'bg-indigo-100 text-indigo-700',
}

interface KanbanColumnProps {
  column: Column
  tasks: Task[]
  projectId: string
  onTaskClick: (task: Task) => void
  onRefresh: () => void
}

export function KanbanColumn({ column, tasks, projectId, onTaskClick, onRefresh }: KanbanColumnProps) {
  const [showNewTask, setShowNewTask] = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState('')

  const { setNodeRef, isOver } = useDroppable({ id: column.id })

  const createTask = useMutation({
    mutationFn: (title: string) =>
      fetch(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, columnId: column.id }),
      }).then((r) => r.json()),
    onSuccess: () => {
      onRefresh()
      setShowNewTask(false)
      setNewTaskTitle('')
    },
  })

  const taskIds = tasks.map((t) => t.id)
  const colorClass = COLUMN_COLORS[column.columnType] || COLUMN_COLORS.CUSTOM

  const pendingAiTasks = tasks.filter((t) => t.pendingConfirm)

  return (
    <div className="flex-shrink-0 w-72 flex flex-col">
      {/* Column header */}
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${colorClass}`}>
            {column.name}
          </span>
          <span className="text-xs text-gray-400 font-medium">{tasks.length}</span>
          {pendingAiTasks.length > 0 && (
            <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">
              🤖 {pendingAiTasks.length}
            </span>
          )}
        </div>
        <button
          onClick={() => setShowNewTask(true)}
          className="text-gray-400 hover:text-indigo-500 text-lg leading-none"
          title="Aggiungi task"
        >
          +
        </button>
      </div>

      {/* Column body */}
      <div
        ref={setNodeRef}
        className={`flex-1 min-h-32 rounded-xl transition-colors ${
          isOver ? 'bg-indigo-50 ring-2 ring-indigo-300' : 'bg-gray-100/80'
        } p-2`}
      >
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onClick={() => onTaskClick(task)}
              />
            ))}
          </div>
        </SortableContext>

        {/* Quick add task */}
        {showNewTask && (
          <div className="mt-2 bg-white rounded-lg p-2 border-2 border-indigo-300 shadow-sm">
            <textarea
              autoFocus
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && newTaskTitle.trim()) {
                  e.preventDefault()
                  createTask.mutate(newTaskTitle.trim())
                }
                if (e.key === 'Escape') {
                  setShowNewTask(false)
                  setNewTaskTitle('')
                }
              }}
              placeholder="Titolo task... (Enter per aggiungere)"
              rows={2}
              className="w-full text-sm resize-none focus:outline-none"
            />
            <div className="flex gap-2 mt-1">
              <button
                onClick={() => newTaskTitle.trim() && createTask.mutate(newTaskTitle.trim())}
                disabled={!newTaskTitle.trim()}
                className="text-xs bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700 disabled:opacity-50"
              >
                Aggiungi
              </button>
              <button
                onClick={() => { setShowNewTask(false); setNewTaskTitle('') }}
                className="text-xs text-gray-500 px-2 py-1 rounded hover:bg-gray-100"
              >
                Annulla
              </button>
            </div>
          </div>
        )}

        {tasks.length === 0 && !showNewTask && (
          <button
            onClick={() => setShowNewTask(true)}
            className="w-full mt-1 py-3 text-xs text-gray-400 hover:text-indigo-500 border-2 border-dashed border-gray-200 rounded-lg hover:border-indigo-300 transition-colors"
          >
            + Aggiungi task
          </button>
        )}
      </div>
    </div>
  )
}
