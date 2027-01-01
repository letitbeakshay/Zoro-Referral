"use client"

import * as React from "react"
import { Camera } from "lucide-react"
import type { ActionResult } from "@/app/admin/actions"
import { useToast } from "@/components/ui/toast"
import { CameraSheet } from "./CameraSheet"

/** A person's photo on their page. Tapping it opens the camera and saves the new one. */
export function PhotoButton({ action, name, hasPhoto, children }: {
  action: (photo: string) => Promise<ActionResult>
  name: string
  hasPhoto: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  const { toast } = useToast()
  const label = hasPhoto ? "Change photo" : "Take photo"

  async function save(photo: string) {
    const result = await action(photo)
    if (result?.error) return result.error
    toast({ type: "success", message: "Photo saved" })
  }

  return (
    <>
      <button type="button" aria-label={`${label} of ${name}`} onClick={() => setOpen(true)} className="relative shrink-0 rounded-full transition active:scale-95">
        {children}
        <span aria-hidden className="absolute -right-1.5 -bottom-1.5 flex size-8 items-center justify-center rounded-full border-2 border-[#1b1b1e] bg-white text-black"><Camera className="size-4" /></span>
      </button>
      <CameraSheet open={open} onOpenChange={setOpen} onPhoto={save} title={name} />
    </>
  )
}
