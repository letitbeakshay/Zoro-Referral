import { notFound } from "next/navigation"
import { addMembership } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { MembershipFields } from "@/components/fit/MembershipFields"
import { PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { usualPlans } from "@/lib/fit/data"
import { addDays, formatDate, todayIn, toYmd } from "@/lib/fit/dates"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Add membership" }

export default async function RenewPage({ params }: PageProps<"/admin/members/[id]/renew">) {
  const { gymId, gym } = await requireStaff()
  const { id } = await params
  const [member, plans] = await Promise.all([
    prisma.member.findFirst({ where: { id, gymId }, select: { name: true, planName: true, expiresOn: true } }),
    usualPlans(gymId),
  ])
  if (!member) notFound()

  // Renewing early starts the day after the current plan, so no days are lost.
  const today = todayIn(gym.timezone)
  const currentEnd = member.expiresOn ? toYmd(member.expiresOn) : null
  const stillActive = currentEnd !== null && currentEnd >= today

  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title={currentEnd ? "Renew membership" : "Add membership"} back={`/admin/members/${id}`} />
      <p className="text-muted-foreground">
        {member.name}
        {stillActive && currentEnd && ` is covered until ${formatDate(currentEnd)}. The new plan starts the day after.`}
      </p>
      <ActionForm action={addMembership.bind(null, id)} submitLabel="Save membership">
        <MembershipFields defaultStart={stillActive ? addDays(currentEnd, 1) : today} defaultPlan={member.planName ?? ""} plans={plans} />
      </ActionForm>
    </Screen>
  )
}
