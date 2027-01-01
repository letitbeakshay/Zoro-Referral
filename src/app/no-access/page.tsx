import { StatusStrip } from "@/components/fit/StatusStrip"
import { SignOutButton } from "@/components/fit/SignOutButton"
import { buttonStyles } from "@/components/fit/ui"

export const metadata = { title: "No access | Zoro Fit" }

export default function NoAccessPage() {
  return (
    <main data-fit className="mx-auto flex min-h-dvh max-w-sm flex-col items-start justify-center gap-4 px-6">
      <StatusStrip />
      <h1 className="text-2xl font-semibold tracking-tight">This account isn&apos;t linked to a gym</h1>
      <p className="text-muted-foreground">Ask your gym&apos;s owner to add you, or sign in with a different account.</p>
      <SignOutButton className={buttonStyles.primary}>Sign out</SignOutButton>
    </main>
  )
}
