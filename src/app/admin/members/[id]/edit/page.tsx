import { notFound } from "next/navigation"
import { updateMember } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { MemberBasics, MemberExtras } from "@/components/fit/MemberFields"
import { PhotoField } from "@/components/fit/PhotoField"
import { Field, PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Edit member" }

export default async function EditMemberPage({ params }: PageProps<"/admin/members/[id]/edit">) {
  const { gymId } = await requireStaff()
  const { id } = await params
  const member = await prisma.member.findFirst({ where: { id, gymId } })
  if (!member) notFound()
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Edit member" back={`/admin/members/${id}`} />
      <ActionForm action={updateMember.bind(null, id)} submitLabel="Save changes">
        <PhotoField current={member.avatar} />
        <MemberBasics member={member} />
        <Field label="Still to pay" hint="₹" name="balanceDue" inputMode="decimal" defaultValue={Number(member.balanceDue) || ""} placeholder="0" autoComplete="off" />
        <MemberExtras member={member} />
      </ActionForm>
    </Screen>
  )
}
