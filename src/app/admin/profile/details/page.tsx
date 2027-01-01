import { updateProfile } from "@/app/admin/actions"
import { ActionForm } from "@/components/fit/ActionForm"
import { PhotoField } from "@/components/fit/PhotoField"
import { Field, PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { staffPhoto } from "@/lib/fit/data"

export const metadata = { title: "Your name and picture" }

export default async function DetailsPage() {
  const staff = await requireStaff()
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Your details" back="/admin/profile" />
      <ActionForm action={updateProfile} submitLabel="Save">
        <PhotoField current={await staffPhoto(staff.userId)} />
        <Field label="Your name" name="name" defaultValue={staff.name ?? ""} autoComplete="name" maxLength={60} />
        <p className="text-sm text-muted-foreground">You sign in as {staff.email}</p>
      </ActionForm>
    </Screen>
  )
}
