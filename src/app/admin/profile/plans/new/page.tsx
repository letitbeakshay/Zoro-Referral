import { savePlan } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { PlanFields } from "@/components/fit/PlanFields"
import { PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"

export const metadata = { title: "New plan" }

export default async function NewPlanPage() {
  await requireStaff()
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="New plan" back="/admin/profile/plans" />
      <ActionForm action={savePlan.bind(null, null)} submitLabel="Add plan">
        <PlanFields />
      </ActionForm>
    </Screen>
  )
}
