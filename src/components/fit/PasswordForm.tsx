"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/ui/toast"
import { signOutOtherPhones } from "@/app/admin/actions"
import { ActionForm } from "./ActionForm"
import { Field } from "./ui"

const MIN = 8

/** Checks the current password first, so an unlocked phone isn't enough to take over the account. */
export function PasswordForm({ email }: { email: string }) {
  const router = useRouter()
  const { toast } = useToast()
  const [show, setShow] = React.useState(false)
  const type = show ? "text" : "password"

  async function change(form: FormData) {
    const current = String(form.get("current"))
    const next = String(form.get("next"))
    if (!current) return { error: "Enter your current password", field: "current" }
    if (next.length < MIN) return { error: `Use at least ${MIN} characters`, field: "next" }
    if (next === current) return { error: "Choose a password you aren't using now", field: "next" }
    if (next !== form.get("again")) return { error: "The two new passwords don't match", field: "again" }

    try {
      const { auth } = (await import("@/lib/supabase/client")).createClient()
      const check = await auth.signInWithPassword({ email, password: current })
      if (check.error) {
        return check.error.code === "invalid_credentials"
          ? { error: "That isn't your current password", field: "current" }
          : { error: check.error.status === 429 ? "Too many tries. Wait a few minutes and try again." : "Couldn't check your password. Check your connection and try again." }
      }
      const { error } = await auth.updateUser({ password: next })
      if (error) {
        if (error.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one.", field: "next" }
        return { error: "The password wasn't changed. Please try again." }
      }
      // The change is already saved, so a failure here isn't an error.
      await Promise.allSettled([signOutOtherPhones(), auth.signOut()])
    } catch {
      return { error: "Couldn't reach the server. Check your connection and try again." }
    }
    toast({ type: "success", message: "Password changed" })
    router.push("/admin/profile")
  }

  return (
    <ActionForm action={change} submitLabel="Change password">
      {/* Lets the phone's password manager update the right login. */}
      <input type="email" name="username" value={email} readOnly autoComplete="username" className="hidden" />
      <Field label="Current password" name="current" type={type} autoComplete="current-password" autoCapitalize="none" />
      <Field label="New password" hint={`at least ${MIN} characters`} name="next" type={type} autoComplete="new-password" autoCapitalize="none" />
      <Field label="New password again" name="again" type={type} autoComplete="new-password" autoCapitalize="none" />
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm font-medium">
        <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} className="size-5 accent-primary" /> Show passwords
      </label>
      <p className="text-sm text-muted-foreground">Other phones using this login will have to sign in again with the new password.</p>
    </ActionForm>
  )
}
