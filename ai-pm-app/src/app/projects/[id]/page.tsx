import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ProjectBoardClient } from './ProjectBoardClient'

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect('/login')

  const { id } = await params
  return <ProjectBoardClient projectId={id} userId={session.user.id!} />
}
