"use client"

import * as React from "react"
import { Camera, ImagePlus, X } from "lucide-react"
import { cn } from "@/lib/utils"

const SIZE = 160

/** Crops to a centred square and shrinks to about 5 KB, so photos barely use any storage. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = SIZE
    const ctx = canvas.getContext("2d")
    if (!ctx || !side) throw new Error("Can't read this image")
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE)
    return canvas.toDataURL("image/jpeg", 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}

const option =
  "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium transition hover:bg-accent active:scale-[0.98] has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"

/** Take or choose a member's photo. Nothing is sent unless the photo was changed. */
export function PhotoField({ current = null }: { current?: string | null }) {
  const [photo, setPhoto] = React.useState(current)
  const [error, setError] = React.useState(false)

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setError(false)
    try {
      setPhoto(await shrink(file))
    } catch {
      setError(true)
    } finally {
      input.value = "" // lets the same picture be picked again
    }
  }

  return (
    <div role="group" aria-label="Photo" className="flex items-center gap-4">
      <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground">
        {/* eslint-disable-next-line @next/next/no-img-element -- small private photo */}
        {photo ? <img src={photo} alt="Member's photo" className="size-full object-cover" /> : <Camera aria-hidden className="size-7" />}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap gap-2">
          {/* Only phones and tablets open the camera from here; computers would just show the file picker. */}
          <label className={cn(option, "hidden [@media(pointer:coarse)]:inline-flex")}>
            <Camera aria-hidden className="size-4" /> {photo ? "Retake" : "Take photo"}
            <input type="file" accept="image/*" capture="environment" onChange={onPick} className="sr-only" />
          </label>
          <label className={option}>
            <ImagePlus aria-hidden className="size-4" /> Choose photo
            <input type="file" accept="image/*" onChange={onPick} className="sr-only" />
          </label>
          {photo && (
            <button type="button" onClick={() => setPhoto(null)} className={option}>
              <X aria-hidden className="size-4" /> Remove
            </button>
          )}
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-bad">That file couldn&apos;t be opened. Try another photo.</p>}
      </div>
      {photo !== current && <input type="hidden" name="avatar" value={photo ?? ""} />}
    </div>
  )
}
