import Link from "next/link"
import { Plus } from "lucide-react"
import { MemberList } from "@/components/fit/PeopleLists"
import { buttonStyles, PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { listMembers } from "@/lib/fit/data"
import { todayIn } from "@/lib/fit/dates"

export const metadata = { title: "Members" }

export default async function MembersPage() {
  const { gymId, gym } = await requireStaff()
  return (
    <Screen className="space-y-4">
      <PageHeader title="Members" action={<Link href="/admin/members/new" className={`${buttonStyles.primary} h-11 px-4`}><Plus className="size-4.5" /> Add</Link>} />
      <MemberList members={await listMembers(gymId)} gymName={gym.name} today={todayIn(gym.timezone)} />
    </Screen>
  )
}
