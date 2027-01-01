"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { MessageCircle } from "lucide-react"
import { cn } from "@/lib/utils"

/** Opens WhatsApp with the message ready. Pass leadId or memberId to note it in their activity. */
export function WhatsAppButton({ href, name, leadId, memberId, invoice, className, children }: {
  href: string
  name: string
  leadId?: string
  memberId?: string
  /** The invoice number, when that is what the message sends. */
  invoice?: string
  className?: string
  children?: React.ReactNode
}) {
  const router = useRouter()

  function note() {
    if (!leadId && !memberId) return
    // Not a server action: see api/admin/contact.
    const body = new Blob([JSON.stringify({ leadId, memberId, invoice })], { type: "application/json" })
    if (!navigator.sendBeacon("/api/admin/contact", body)) return
    // Show it once they are back from WhatsApp, or shortly if they never left.
    const timer = setTimeout(show, 1500)
    function show() {
      if (document.visibilityState !== "visible") return
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", show)
      router.refresh()
    }
    document.addEventListener("visibilitychange", show)
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`WhatsApp ${name}`}
      onClick={note}
      className={cn("flex items-center justify-center gap-2", className ?? "size-11 rounded-full bg-primary text-primary-foreground transition hover:bg-primary/85 active:scale-95")}
    >
      <MessageCircle className="size-4.5 shrink-0" />
      {children}
    </a>
  )
}
