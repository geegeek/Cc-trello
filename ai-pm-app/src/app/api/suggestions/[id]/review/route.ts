import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { applySuggestion } from '@/lib/ai'

export async function POST(request: Request, ctx: RouteContext<'/api/suggestions/[id]/review'>) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: 'Non autenticato' }, { status: 401 })

  const { id } = await ctx.params
  const { action, note } = await request.json()

  if (!['approve', 'reject'].includes(action)) {
    return Response.json({ error: 'Azione non valida. Usa approve o reject' }, { status: 400 })
  }

  const suggestion = await prisma.aISuggestion.findFirst({
    where: { id, project: { userId: session.user.id } },
  })

  if (!suggestion) return Response.json({ error: 'Suggerimento non trovato' }, { status: 404 })
  if (suggestion.status !== 'PENDING') {
    return Response.json({ error: 'Suggerimento già revisionato' }, { status: 400 })
  }

  if (action === 'approve') {
    const result = await applySuggestion(id, session.user.id)
    return Response.json(result)
  } else {
    await prisma.aISuggestion.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
        reviewedById: session.user.id,
        reviewNote: note || null,
      },
    })
    return Response.json({ success: true, action: 'rejected' })
  }
}
