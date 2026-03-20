import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, ctx: RouteContext<'/api/tasks/[id]'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const task = await prisma.task.findFirst({
    where: {
      id,
      project: { userId: session.user.id },
    },
    include: {
      column: true,
      owner: { select: { id: true, name: true, image: true } },
      history: { orderBy: { createdAt: 'desc' } },
      project: { select: { id: true, name: true } },
    },
  })

  if (!task) return Response.json({ error: 'Task non trovato' }, { status: 404 })
  return Response.json(task)
}

export async function PATCH(request: Request, ctx: RouteContext<'/api/tasks/[id]'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const task = await prisma.task.findFirst({
    where: { id, project: { userId: session.user.id } },
  })
  if (!task) return Response.json({ error: 'Task non trovato' }, { status: 404 })

  const updates = await request.json()
  const { title, description, status, priority, columnId, dueDate, tags, contextNote, ownerId } = updates

  // Track changes for audit trail
  const changes: { field: string; old: unknown; new: unknown }[] = []
  if (title !== undefined && title !== task.title) changes.push({ field: 'title', old: task.title, new: title })
  if (status !== undefined && status !== task.status) changes.push({ field: 'status', old: task.status, new: status })
  if (priority !== undefined && priority !== task.priority) changes.push({ field: 'priority', old: task.priority, new: priority })
  if (columnId !== undefined && columnId !== task.columnId) changes.push({ field: 'columnId', old: task.columnId, new: columnId })

  const updated = await prisma.task.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(status !== undefined && { status }),
      ...(priority !== undefined && { priority }),
      ...(columnId !== undefined && { columnId }),
      ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
      ...(tags !== undefined && { tags }),
      ...(contextNote !== undefined && { contextNote }),
      ...(ownerId !== undefined && { ownerId }),
      updatedBy: session.user.id,
    },
    include: {
      column: true,
      owner: { select: { id: true, name: true, image: true } },
    },
  })

  // Create history entries for each change
  for (const change of changes) {
    await prisma.taskHistory.create({
      data: {
        taskId: id,
        changeType: `${change.field}_change`,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        oldValue: { [change.field]: change.old } as any,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        newValue: { [change.field]: change.new } as any,
        actorType: 'USER',
        actorId: session.user.id,
      },
    })
  }

  return Response.json(updated)
}

export async function DELETE(_req: Request, ctx: RouteContext<'/api/tasks/[id]'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const task = await prisma.task.findFirst({
    where: { id, project: { userId: session.user.id } },
  })
  if (!task) return Response.json({ error: 'Task non trovato' }, { status: 404 })

  // Soft delete only - never hard delete
  await prisma.task.update({
    where: { id },
    data: { softDeleted: true, updatedBy: session.user.id },
  })

  await prisma.taskHistory.create({
    data: {
      taskId: id,
      changeType: 'soft_deleted',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      oldValue: { softDeleted: false } as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      newValue: { softDeleted: true } as any,
      reason: 'Task rimosso (soft delete)',
      actorType: 'USER',
      actorId: session.user.id,
    },
  })

  return Response.json({ success: true })
}
