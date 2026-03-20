'use client'

import { useState } from 'react'
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { KanbanColumn } from './KanbanColumn'
import { TaskCard } from './TaskCard'
import type { Task } from '@/app/projects/[id]/ProjectBoardClient'

interface Column {
  id: string
  name: string
  order: number
  columnType: string
  color?: string
}

interface Project {
  id: string
  name: string
  columns: Column[]
  tasks: Task[]
}

interface KanbanBoardProps {
  project: Project
  onTaskClick: (task: Task) => void
  onRefresh: () => void
}

export function KanbanBoard({ project, onTaskClick, onRefresh }: KanbanBoardProps) {
  const qc = useQueryClient()
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [showNewColumn, setShowNewColumn] = useState(false)
  const [newColumnName, setNewColumnName] = useState('')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  const moveTask = useMutation({
    mutationFn: ({ taskId, columnId }: { taskId: string; columnId: string }) =>
      fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ columnId }),
      }).then((r) => r.json()),
    onSuccess: () => onRefresh(),
  })

  const addColumn = useMutation({
    mutationFn: (name: string) =>
      fetch(`/api/projects/${project.id}/columns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }).then((r) => r.json()),
    onSuccess: () => {
      onRefresh()
      setShowNewColumn(false)
      setNewColumnName('')
    },
  })

  const handleDragStart = (event: DragStartEvent) => {
    const task = project.tasks.find((t) => t.id === event.active.id)
    setActiveTask(task || null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTask(null)

    if (!over) return

    const taskId = active.id as string
    const overId = over.id as string

    // over can be a column id or a task id
    const task = project.tasks.find((t) => t.id === taskId)
    if (!task) return

    // Check if dropped on a column
    const targetColumn = project.columns.find((c) => c.id === overId)
    if (targetColumn && targetColumn.id !== task.columnId) {
      moveTask.mutate({ taskId, columnId: targetColumn.id })
      return
    }

    // Check if dropped on another task (use that task's column)
    const targetTask = project.tasks.find((t) => t.id === overId)
    if (targetTask && targetTask.columnId !== task.columnId) {
      moveTask.mutate({ taskId, columnId: targetTask.columnId })
    }
  }

  const sortedColumns = [...project.columns].sort((a, b) => a.order - b.order)
  const tasksByColumn = sortedColumns.reduce<Record<string, Task[]>>((acc, col) => {
    acc[col.id] = project.tasks.filter((t) => t.columnId === col.id && !t.softDeleted)
    return acc
  }, {})

  // For DndContext droppable IDs
  const columnIds = sortedColumns.map((c) => c.id)

  return (
    <div className="h-full overflow-x-auto">
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
          <div className="flex gap-4 p-6 h-full min-h-[calc(100vh-120px)] items-start">
            {sortedColumns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                tasks={tasksByColumn[column.id] || []}
                projectId={project.id}
                onTaskClick={onTaskClick}
                onRefresh={onRefresh}
              />
            ))}

            {/* Add Column */}
            <div className="flex-shrink-0 w-72">
              {showNewColumn ? (
                <div className="bg-white rounded-xl border-2 border-indigo-300 p-3">
                  <input
                    autoFocus
                    type="text"
                    value={newColumnName}
                    onChange={(e) => setNewColumnName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newColumnName.trim()) addColumn.mutate(newColumnName.trim())
                      if (e.key === 'Escape') setShowNewColumn(false)
                    }}
                    placeholder="Nome colonna..."
                    className="w-full text-sm px-2 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-2"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => newColumnName.trim() && addColumn.mutate(newColumnName.trim())}
                      disabled={!newColumnName.trim()}
                      className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Aggiungi
                    </button>
                    <button
                      onClick={() => setShowNewColumn(false)}
                      className="text-xs text-gray-500 px-3 py-1.5 rounded-lg hover:bg-gray-100"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowNewColumn(true)}
                  className="w-full h-12 border-2 border-dashed border-gray-300 rounded-xl text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors text-sm font-medium"
                >
                  + Nuova Colonna
                </button>
              )}
            </div>
          </div>
        </SortableContext>

        <DragOverlay>
          {activeTask && <TaskCard task={activeTask} isDragging />}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
