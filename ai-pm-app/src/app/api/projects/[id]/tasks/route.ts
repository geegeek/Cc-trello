import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, ctx: RouteContext<'/api/projects/[id]/tasks'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const url = new URL(_req.url)
  const includeArchived = url.searchParams.get('archived') === 'true'

  const tasks = await prisma.task.findMany({
    where: {
      projectId,
      softDeleted: includeArchived ? undefined : false,
    },
    include: {
      column: true,
      owner: { select: { id: true, name: true, image: true } },
      history: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: [{ column: { order: 'asc' } }, { updatedAt: 'desc' }],
  })

  return Response.json(tasks)
}

export async function POST(request: Request, ctx: RouteContext<'/api/projects/[id]/tasks'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const { title, description, columnId, priority, dueDate, tags, contextNote } = await request.json()
  if (!title) return Response.json({ error: 'Titolo obbligatorio' }, { status: 400 })
  if (!columnId) return Response.json({ error: 'Colonna obbligatoria' }, { status: 400 })

  const column = await prisma.boardColumn.findFirst({ where: { id: columnId, projectId } })
  if (!column) return Response.json({ error: 'Colonna non trovata' }, { status: 404 })

  const task = await prisma.task.create({
    data: {
      projectId,
      columnId,
      title,
      description,
      priority: priority || 'MEDIUM',
      dueDate: dueDate ? new Date(dueDate) : null,
      tags: tags || [],
      contextNote,
      createdBy: 'user',
    },
    include: {
      column: true,
      owner: { select: { id: true, name: true, image: true } },
    },
  })

  await prisma.taskHistory.create({
    data: {
      taskId: task.id,
      changeType: 'created',
      newValue: { title: task.title, columnId, priority: task.priority },
      reason: 'Task creato manualmente',
      actorType: 'USER',
      actorId: session.user.id,
    },
  })

  return Response.json(task, { status: 201 })
}
