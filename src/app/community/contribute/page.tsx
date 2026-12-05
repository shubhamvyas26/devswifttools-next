import ContributorClient from '@/components/interview/ContributorClient'
import { getCurrentUser } from '@/lib/auth-helpers'
import { redirect } from 'next/navigation'

export const metadata = {
  title: 'My Contributions - Interview Prep | DevSwiftTools',
  description: 'View and manage your interview question contributions',
}

export default async function ContributePage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/community/community')
  }

  return <ContributorClient user={user} />
}
