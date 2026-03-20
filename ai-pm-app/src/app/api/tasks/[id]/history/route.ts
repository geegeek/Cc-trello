import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(_req: Request, ctx: RouteContext<'/api/tasks/[id]/history'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const task = await prisma.task.findFirst({
    where: { id, project: { userId: session.user.id } },
  })
  if (!task) return Response.json({ error: 'Task non trovato' }, { status: 404 })

  const history = await prisma.taskHistory.findMany({
    where: { taskId: id },
    include: { actor: { select: { id: true, name: true, image: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return Response.json(history)
}
