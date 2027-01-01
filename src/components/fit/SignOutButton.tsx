"use client"

import { useRouter } from "next/navigation"
import { useToast } from "@/components/ui/toast"

/** Signs out this phone. Other phones using the same login stay signed in. */
export function SignOutButton(props: React.ComponentProps<"button">) {
  const router = useRouter()
  const { toast } = useToast()

  return (
    <button
      {...props}
      type="button"
      onClick={async () => {
        const response = await fetch("/api/session", { method: "DELETE" }).catch(() => null)
        if (!response?.ok) {
          toast({ type: "error", message: "Couldn't sign out. Check your connection and try again." })
          return
        }
        router.replace("/login")
        router.refresh()
      }}
    />
  )
}
