"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import { logContact } from "@/app/admin/actions"
import { cn } from "@/lib/utils"

/** Opens WhatsApp with the message ready. Pass memberId to note that they were contacted. */
export function WhatsAppButton({ href, name, memberId, className, children }: {
  href: string
  name: string
  memberId?: string
  className?: string
  children?: React.ReactNode
}) {
  const [, startTransition] = React.useTransition()
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`WhatsApp ${name}`}
      onClick={() => {
        if (memberId) startTransition(async () => { await logContact(memberId) })
      }}
      className={cn("flex items-center justify-center gap-2", className ?? "size-11 rounded-full bg-primary text-primary-foreground transition hover:bg-primary/85 active:scale-95")}
    >
      <MessageCircle className="size-4.5" />
      {children}
    </a>
  )
}
