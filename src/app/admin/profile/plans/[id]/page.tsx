import { notFound } from "next/navigation"
import { deletePlan, savePlan } from "@/app/admin/actions"
import { ActionButton, ActionForm } from "@/components/fit/ActionForm"
import { PlanFields } from "@/components/fit/PlanFields"
import { PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { gymPlans } from "@/lib/fit/data"

export const metadata = { title: "Edit plan" }

export default async function EditPlanPage({ params }: PageProps<"/admin/profile/plans/[id]">) {
  const { gymId } = await requireStaff()
  const { id } = await params
  const plan = (await gymPlans(gymId)).find((item) => item.id === id)
  if (!plan) notFound()
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Edit plan" back="/admin/profile/plans" />
      <ActionForm action={savePlan.bind(null, id)} submitLabel="Save plan">
        <PlanFields plan={plan} />
        <p className="text-sm text-muted-foreground">Changes are for new sales only. Members who already bought it keep what they paid for.</p>
      </ActionForm>
      <ActionButton action={deletePlan.bind(null, id)} confirm={`Remove ${plan.name}? Members who already have it keep it.`} className="h-11 text-sm font-medium text-bad">
        Remove this plan
      </ActionButton>
    </Screen>
  )
}
