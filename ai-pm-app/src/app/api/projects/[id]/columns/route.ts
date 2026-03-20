import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, ctx: RouteContext<'/api/projects/[id]/columns'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const columns = await prisma.boardColumn.findMany({
    where: { projectId },
    orderBy: { order: 'asc' },
  })

  return Response.json(columns)
}

export async function POST(request: Request, ctx: RouteContext<'/api/projects/[id]/columns'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const { name, columnType, color } = await request.json()
  if (!name) return Response.json({ error: 'Nome colonna obbligatorio' }, { status: 400 })

  const maxOrder = await prisma.boardColumn.aggregate({
    where: { projectId },
    _max: { order: true },
  })

  const column = await prisma.boardColumn.create({
    data: {
      projectId,
      name,
      columnType: columnType || 'CUSTOM',
      color,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  })

  return Response.json(column, { status: 201 })
}

export async function PATCH(request: Request, ctx: RouteContext<'/api/projects/[id]/columns'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  // Reorder columns: expects { columns: [{ id, order }] }
  const { columns } = await request.json()
  if (!Array.isArray(columns)) return Response.json({ error: 'Formato non valido' }, { status: 400 })

  await Promise.all(
    columns.map(({ id, order }: { id: string; order: number }) =>
      prisma.boardColumn.update({ where: { id, projectId }, data: { order } })
    )
  )

  return Response.json({ success: true })
}
