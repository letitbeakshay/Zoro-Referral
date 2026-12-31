import { createMember } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { MemberBasics, MemberExtras } from "@/components/fit/MemberFields"
import { OptionalMembership } from "@/components/fit/MembershipFields"
import { PhotoField } from "@/components/fit/PhotoField"
import { PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { usualPlans } from "@/lib/fit/data"
import { todayIn } from "@/lib/fit/dates"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "New member" }

export default async function NewMemberPage({ searchParams }: PageProps<"/admin/members/new">) {
  const { gymId, gym } = await requireStaff()
  const { lead: leadId } = await searchParams
  const [plans, lead] = await Promise.all([
    usualPlans(gymId),
    typeof leadId === "string" ? prisma.lead.findFirst({ where: { id: leadId, gymId, status: "open" } }) : null,
  ])

  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title={lead ? "Convert to member" : "New member"} back={lead ? `/admin/leads/${lead.id}` : "/admin/members"} />
      <ActionForm action={createMember.bind(null, lead?.id ?? null)} submitLabel="Add member">
        <PhotoField />
        <MemberBasics member={lead ?? undefined} />
        <OptionalMembership defaultStart={todayIn(gym.timezone)} plans={plans} />
        <MemberExtras member={lead ? { notes: lead.notes } : undefined} />
      </ActionForm>
    </Screen>
  )
}
