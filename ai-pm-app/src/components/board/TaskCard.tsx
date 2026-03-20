'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Task } from '@/app/projects/[id]/ProjectBoardClient'

const PRIORITY_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  LOW: { label: 'Bassa', color: 'text-gray-400', dot: 'bg-gray-300' },
  MEDIUM: { label: 'Media', color: 'text-blue-500', dot: 'bg-blue-400' },
  HIGH: { label: 'Alta', color: 'text-orange-500', dot: 'bg-orange-400' },
  URGENT: { label: 'Urgente', color: 'text-red-500', dot: 'bg-red-500' },
}

interface TaskCardProps {
  task: Task
  onClick?: () => void
  isDragging?: boolean
}

export function TaskCard({ task, onClick, isDragging }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging: isSortableDragging } =
    useSortable({ id: task.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isSortableDragging ? 0.4 : 1,
  }

  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.MEDIUM

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`bg-white rounded-lg p-3 shadow-sm border cursor-pointer transition-all select-none ${
        isDragging
          ? 'shadow-xl rotate-1 border-indigo-300'
          : 'border-gray-200 hover:border-indigo-300 hover:shadow-md'
      } ${task.pendingConfirm ? 'border-l-4 border-l-amber-400' : ''} ${
        task.aiGenerated && !task.pendingConfirm ? 'border-l-4 border-l-indigo-400' : ''
      }`}
    >
      {/* Badges */}
      <div className="flex items-center gap-1 mb-1.5 flex-wrap">
        {task.aiGenerated && !task.pendingConfirm && (
          <span className="text-xs bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full font-medium">
            🤖 AI
          </span>
        )}
        {task.pendingConfirm && (
          <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium animate-pulse">
            ⏳ Da confermare
          </span>
        )}
        {task.tags.slice(0, 2).map((tag) => (
          <span key={tag} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
            {tag}
          </span>
        ))}
      </div>

      {/* Title */}
      <p className="text-sm font-medium text-gray-900 leading-tight">{task.title}</p>

      {/* Description snippet */}
      {task.description && !task.pendingConfirm && (
        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{task.description}</p>
      )}

      {/* Context note (AI generated) */}
      {task.contextNote && task.aiGenerated && (
        <p className="text-xs text-indigo-600 mt-1 line-clamp-1 italic">💡 {task.contextNote}</p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-1">
          <div className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
          <span className={`text-xs ${priority.color}`}>{priority.label}</span>
        </div>

        <div className="flex items-center gap-2">
          {task.dueDate && (
            <span className="text-xs text-gray-400">
              {new Date(task.dueDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}
            </span>
          )}
          {task.confidenceScore !== undefined && task.confidenceScore !== null && (
            <span className="text-xs text-gray-400">
              {Math.round(task.confidenceScore * 100)}%
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
