import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { analyzeProjectInput } from '@/lib/ai'

export async function GET(_req: Request, ctx: RouteContext<'/api/projects/[id]/events'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const events = await prisma.eventLog.findMany({
    where: { projectId },
    include: {
      aiSuggestions: { orderBy: { createdAt: 'desc' } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return Response.json(events)
}

export async function POST(request: Request, ctx: RouteContext<'/api/projects/[id]/events'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id: projectId } = await ctx.params
  const project = await prisma.project.findFirst({ where: { id: projectId, userId: session.user.id } })
  if (!project) return Response.json({ error: 'Progetto non trovato' }, { status: 404 })

  const { content, sourceType } = await request.json()
  if (!content) return Response.json({ error: 'Contenuto obbligatorio' }, { status: 400 })

  const result = await analyzeProjectInput(projectId, content, sourceType || 'TEXT')
  return Response.json(result, { status: 201 })
}
