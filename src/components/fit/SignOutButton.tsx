"use client"

import { useRouter } from "next/navigation"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"

export function SignOutButton(props: React.ComponentProps<"button">) {
  const router = useRouter()
  const { toast } = useToast()

  return (
    <button
      {...props}
      type="button"
      onClick={async () => {
        const { error } = await createClient().auth.signOut()
        if (error) {
          toast({ type: "error", message: "Couldn't sign out. Check your connection and try again." })
          return
        }
        router.replace("/login")
        router.refresh()
      }}
    />
  )
}
