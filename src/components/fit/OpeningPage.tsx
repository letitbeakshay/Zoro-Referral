"use client"

import { createPortal } from "react-dom"
import { useLinkStatus } from "next/link"
import { ArrowLeft } from "lucide-react"
import { Avatar } from "./ui"

/**
 * The start of a person's page, drawn from what the list already knows, so a
 * tap always answers at once. Place inside the <Link>. The tabs stay usable.
 */
export function OpeningPage({ title, name, photo }: { title: string; name: string; photo?: string | null }) {
  const { pending } = useLinkStatus()
  if (!pending) return null
  return createPortal(
    <div data-opening role="status" aria-label={`Opening ${name}`} className="fit-opening fixed inset-0 z-20 overflow-hidden bg-background px-4 pt-[calc(1rem+env(safe-area-inset-top))] md:left-64 md:px-8 md:pt-8">
      <div aria-hidden className="mx-auto max-w-5xl">
        <div className="max-w-2xl space-y-4">
          <div className="fit-top flex min-h-11 items-center gap-3">
            <span className="-ml-1 flex size-11 items-center justify-center rounded-full bg-muted"><ArrowLeft className="size-5" /></span>
            <span className="text-2xl font-semibold tracking-tight">{title}</span>
          </div>
          <div className="flex h-44 items-start gap-4 rounded-[2rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] p-5 text-white">
            <Avatar name={name} src={photo} size="lg" />
            <span className="min-w-0 truncate pt-4 text-xl font-semibold tracking-tight">{name}</span>
          </div>
          <div className="h-36 animate-pulse rounded-3xl bg-muted" />
          <div className="h-56 animate-pulse rounded-3xl bg-muted" />
        </div>
      </div>
    </div>,
    document.body
  )
}
