import { notFound } from "next/navigation"
import { updateLead } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { LeadFields } from "@/components/fit/LeadFields"
import { PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Edit lead" }

export default async function EditLeadPage({ params }: PageProps<"/admin/leads/[id]/edit">) {
  const { gymId } = await requireStaff()
  const { id } = await params
  const lead = await prisma.lead.findFirst({ where: { id, gymId } })
  if (!lead) notFound()
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Edit lead" back={`/admin/leads/${id}`} />
      <ActionForm action={updateLead.bind(null, id)} submitLabel="Save changes">
        <LeadFields lead={lead} />
      </ActionForm>
    </Screen>
  )
}
