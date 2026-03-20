import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) {
    return Response.json({ error: 'Non autenticato' }, { status: 401 })
  }

  const projects = await prisma.project.findMany({
    where: { userId: session.user.id, softDeleted: false },
    include: {
      _count: {
        select: {
          tasks: { where: { softDeleted: false } },
          aiSuggestions: { where: { status: 'PENDING' } },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return Response.json(projects)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return Response.json({ error: 'Non autenticato' }, { status: 401 })
  }

  const { name, client, description, phase } = await request.json()

  if (!name) {
    return Response.json({ error: 'Nome progetto obbligatorio' }, { status: 400 })
  }

  const project = await prisma.project.create({
    data: {
      name,
      client,
      description,
      phase,
      userId: session.user.id,
    },
  })

  // Create default columns
  const defaultColumns = [
    { name: 'Inbox', order: 0, columnType: 'INBOX' as const },
    { name: 'Da fare', order: 1, columnType: 'CUSTOM' as const },
    { name: 'In corso', order: 2, columnType: 'IN_PROGRESS' as const },
    { name: 'In attesa', order: 3, columnType: 'WAITING' as const },
    { name: 'Completato', order: 4, columnType: 'DONE' as const },
  ]

  await prisma.boardColumn.createMany({
    data: defaultColumns.map((c) => ({ ...c, projectId: project.id })),
  })

  return Response.json(project, { status: 201 })
}
