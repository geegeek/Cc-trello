import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, ctx: RouteContext<'/api/projects/[id]/suggestions'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const url = new URL(_req.url)
  const status = url.searchParams.get('status') || 'PENDING'

  const suggestions = await prisma.aISuggestion.findMany({
    where: { projectId, status: status as 'PENDING' },
    include: {
      eventLog: true,
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: [{ confidenceScore: 'desc' }, { createdAt: 'desc' }],
  })

  return Response.json(suggestions)
}
