import { createLead } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { LeadFields } from "@/components/fit/LeadFields"
import { PageHeader } from "@/components/fit/ui"
import { requireStaff } from "@/lib/fit/auth"
import { addDays, todayIn } from "@/lib/fit/dates"

export const metadata = { title: "New lead" }

export default async function NewLeadPage() {
  const { gym } = await requireStaff()
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="New lead" back="/admin/leads" />
      <ActionForm action={createLead} submitLabel="Save lead">
        <LeadFields defaultFollowUp={addDays(todayIn(gym.timezone), 1)} />
      </ActionForm>
    </div>
  )
}
