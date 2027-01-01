import { StatusStrip } from "@/components/fit/StatusStrip"
import { SignOutButton } from "@/components/fit/SignOutButton"
import { buttonStyles } from "@/components/fit/ui"

export const metadata = { title: "No access | Zoro Fit" }

export default function NoAccessPage() {
  return (
    <div data-fit className="flex min-h-dvh flex-col bg-background pt-[env(safe-area-inset-top)]">
      <StatusStrip />
      <header className="bg-[#333337] px-6 py-5 font-semibold text-white">Zoro Fit</header>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-start justify-center gap-4 px-6">
        <h1 className="text-2xl font-semibold tracking-tight">This account isn&apos;t linked to a gym</h1>
        <p className="text-muted-foreground">Ask your gym&apos;s owner to add you, or sign in with a different account.</p>
        <SignOutButton className={buttonStyles.primary}>Sign out</SignOutButton>
      </main>
    </div>
  )
}
