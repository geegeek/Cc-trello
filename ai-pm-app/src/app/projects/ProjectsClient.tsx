'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { formatDistanceToNow } from 'date-fns'
import { it } from 'date-fns/locale'

interface User {
  id?: string
  name?: string | null
  email?: string | null
  image?: string | null
}

interface Project {
  id: string
  name: string
  client?: string
  description?: string
  status: string
  phase?: string
  createdAt: string
  updatedAt: string
  _count: {
    tasks: number
    aiSuggestions: number
  }
}

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Attivo',
  ON_HOLD: 'In pausa',
  CLOSED: 'Chiuso',
  ARCHIVED: 'Archiviato',
}

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-700',
  ON_HOLD: 'bg-yellow-100 text-yellow-700',
  CLOSED: 'bg-gray-100 text-gray-600',
  ARCHIVED: 'bg-gray-100 text-gray-400',
}

export function ProjectsClient({ user }: { user: User }) {
  const qc = useQueryClient()
  const [showNewProject, setShowNewProject] = useState(false)
  const [form, setForm] = useState({ name: '', client: '', description: '', phase: '' })

  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => fetch('/api/projects').then((r) => r.json()),
  })

  const createProject = useMutation({
    mutationFn: (data: typeof form) =>
      fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then((r) => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      setShowNewProject(false)
      setForm({ name: '', client: '', description: '', phase: '' })
    },
  })

  const activeProjects = projects.filter((p) => p.status === 'ACTIVE')
  const otherProjects = projects.filter((p) => p.status !== 'ACTIVE')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🧠</span>
            <h1 className="text-xl font-bold text-gray-900">AI Project Manager</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">{user.name || user.email}</span>
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Esci
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Progetti</h2>
            <p className="text-gray-500 mt-1">
              {activeProjects.length} attivi · {projects.length} totali
            </p>
          </div>
          <button
            onClick={() => setShowNewProject(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
          >
            <span>+</span> Nuovo Progetto
          </button>
        </div>

        {isLoading ? (
          <div className="text-center py-16 text-gray-400">Caricamento...</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-4">📋</div>
            <p className="text-gray-500 text-lg">Nessun progetto ancora</p>
            <p className="text-gray-400 mt-1">Crea il tuo primo progetto per iniziare</p>
            <button
              onClick={() => setShowNewProject(true)}
              className="mt-6 bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700"
            >
              Crea Progetto
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {activeProjects.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                  Progetti Attivi
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeProjects.map((p) => (
                    <ProjectCard key={p.id} project={p} />
                  ))}
                </div>
              </section>
            )}

            {otherProjects.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                  Altri Progetti
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {otherProjects.map((p) => (
                    <ProjectCard key={p.id} project={p} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* New Project Modal */}
      {showNewProject && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg">
            <h3 className="text-lg font-semibold mb-4">Nuovo Progetto</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome progetto *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Es. Migrazione server cliente ABC"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                <input
                  type="text"
                  value={form.client}
                  onChange={(e) => setForm({ ...form, client: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Nome cliente"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descrizione</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Obiettivo e contesto del progetto..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fase corrente</label>
                <input
                  type="text"
                  value={form.phase}
                  onChange={(e) => setForm({ ...form, phase: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Es. Analisi, Sviluppo, Test..."
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowNewProject(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                Annulla
              </button>
              <button
                onClick={() => createProject.mutate(form)}
                disabled={!form.name || createProject.isPending}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {createProject.isPending ? 'Creazione...' : 'Crea Progetto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  function ProjectCard({ project }: { project: Project }) {
    const pendingSuggestions = project._count.aiSuggestions

    return (
      <Link href={`/projects/${project.id}`}>
        <div className="bg-white rounded-xl border border-gray-200 p-5 hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-gray-900 group-hover:text-indigo-600 truncate">
                {project.name}
              </h4>
              {project.client && (
                <p className="text-sm text-gray-500 mt-0.5">{project.client}</p>
              )}
            </div>
            <span className={`ml-2 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[project.status]}`}>
              {STATUS_LABELS[project.status]}
            </span>
          </div>

          {project.description && (
            <p className="text-sm text-gray-600 line-clamp-2 mb-3">{project.description}</p>
          )}

          <div className="flex items-center justify-between text-xs text-gray-400">
            <div className="flex items-center gap-3">
              <span>📋 {project._count.tasks} task</span>
              {pendingSuggestions > 0 && (
                <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                  🤖 {pendingSuggestions} suggerimenti
                </span>
              )}
            </div>
            <span>
              {formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true, locale: it })}
            </span>
          </div>

          {project.phase && (
            <div className="mt-2 text-xs text-indigo-600 font-medium">📍 {project.phase}</div>
          )}
        </div>
      </Link>
    )
  }
}
