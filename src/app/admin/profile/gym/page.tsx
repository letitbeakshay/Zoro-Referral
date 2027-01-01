import { updateGym } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { Field, PageHeader, TextArea } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Gym and invoice details" }

export default async function GymPage() {
  const { gymId } = await requireStaff()
  const gym = await prisma.gym.findUniqueOrThrow({ where: { id: gymId }, select: { name: true, invoiceName: true, phone: true, address: true } })
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Gym details" back="/admin/profile" />
      <ActionForm action={updateGym} submitLabel="Save">
        <Field label="Gym name" hint="in the app and WhatsApp messages" name="name" defaultValue={gym.name} autoComplete="off" />
        <Field label="Name on invoices" hint="if different" name="invoiceName" defaultValue={gym.invoiceName ?? ""} placeholder={gym.name} autoComplete="off" />
        <Field label="Phone on invoices" name="phone" type="tel" defaultValue={gym.phone ?? ""} autoComplete="off" />
        <TextArea label="Address on invoices" name="address" defaultValue={gym.address ?? ""} />
        <p className="text-sm text-muted-foreground">Invoices you already sent will show the new details too.</p>
      </ActionForm>
    </Screen>
  )
}
