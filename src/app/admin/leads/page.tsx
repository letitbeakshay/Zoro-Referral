import Link from "next/link"
import { Plus } from "lucide-react"
import { LeadList } from "@/components/fit/PeopleLists"
import { buttonStyles, PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { listLeads } from "@/lib/fit/data"
import { todayIn } from "@/lib/fit/dates"

export const metadata = { title: "Leads" }

export default async function LeadsPage() {
  const { gymId, gym } = await requireStaff()
  return (
    <Screen className="space-y-4">
      <PageHeader title="Leads" action={<Link href="/admin/leads/new" className={`${buttonStyles.primary} h-11 px-4`}><Plus className="size-4.5" /> Add</Link>} />
      <LeadList leads={await listLeads(gymId)} gymName={gym.name} today={todayIn(gym.timezone)} />
    </Screen>
  )
}
