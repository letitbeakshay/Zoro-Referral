import { PasswordForm } from "@/components/fit/PasswordForm"
import { PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"

export const metadata = { title: "Change password" }

export default async function PasswordPage() {
  const { email } = await requireStaff()
  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Change password" back="/admin/profile" />
      <PasswordForm email={email} />
    </Screen>
  )
}
