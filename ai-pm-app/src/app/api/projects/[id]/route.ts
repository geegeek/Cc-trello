import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, ctx: RouteContext<'/api/projects/[id]'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const project = await prisma.project.findFirst({
    where: { id, userId: session.user.id, softDeleted: false },
    include: {
      columns: { orderBy: { order: 'asc' } },
      tasks: {
        where: { softDeleted: false },
        include: { owner: { select: { id: true, name: true, image: true } } },
        orderBy: { updatedAt: 'desc' },
      },
      _count: {
        select: {
          aiSuggestions: { where: { status: 'PENDING' } },
          eventLogs: true,
        },
      },
    },
  })

  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })
  return Response.json(project)
}

export async function PATCH(request: Request, ctx: RouteContext<'/api/projects/[id]'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const data = await request.json()

  const project = await prisma.project.findFirst({
    where: { id, userId: session.user.id },
  })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  // Only allow safe fields to be updated
  const { name, client, description, phase, status } = data
  const updated = await prisma.project.update({
    where: { id },
    data: { name, client, description, phase, status },
  })

  return Response.json(updated)
}

export async function DELETE(_req: Request, ctx: RouteContext<'/api/projects/[id]'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const project = await prisma.project.findFirst({
    where: { id, userId: session.user.id },
  })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  // Soft delete only
  await prisma.project.update({
    where: { id },
    data: { softDeleted: true },
  })

  return Response.json({ success: true })
}
