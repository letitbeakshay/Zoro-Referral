"use client"

import * as React from "react"
import { Camera, ImagePlus, X } from "lucide-react"
import { shrinkFile } from "@/lib/fit/shrink"
import { CameraSheet } from "./CameraSheet"

const option =
  "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium transition hover:bg-accent active:scale-[0.98] has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2"

/** Take or choose a member's photo. Nothing is sent unless the photo was changed. */
export function PhotoField({ current = null }: { current?: string | null }) {
  const [photo, setPhoto] = React.useState(current)
  const [error, setError] = React.useState(false)
  const [camera, setCamera] = React.useState(false)

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setError(false)
    try {
      setPhoto(await shrinkFile(file))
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
          <button type="button" onClick={() => { setError(false); setCamera(true) }} className={option}>
            <Camera aria-hidden className="size-4" /> {photo ? "Retake" : "Take photo"}
          </button>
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
      <CameraSheet open={camera} onOpenChange={setCamera} onPhoto={setPhoto} />
    </div>
  )
}
