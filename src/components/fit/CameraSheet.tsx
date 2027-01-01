"use client"

import * as React from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { CameraOff, ImagePlus, Loader2, RefreshCcw, X } from "lucide-react"
import { shrinkFile, shrinkSquare } from "@/lib/fit/shrink"
import { cn } from "@/lib/utils"
import { buttonStyles } from "./ui"

/**
 * Takes a photo inside the app. The camera is on only while its picture is on
 * screen: taking the photo, closing, or leaving the app switches it off.
 */
export function CameraSheet({ open, onOpenChange, onPhoto, title = "Take photo" }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Gets the finished photo. Return an error to keep the sheet open and show it. */
  onPhoto: (photo: string) => Promise<string | void> | void
  title?: string
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fit-fade fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content aria-describedby={undefined} className="fit-sheet fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-env(safe-area-inset-top))] overflow-y-auto rounded-t-[2rem] bg-background p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-96 md:-translate-1/2 md:rounded-[2rem] md:pb-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <Dialog.Title className="truncate text-lg font-semibold tracking-tight">{title}</Dialog.Title>
            <Dialog.Close aria-label="Close camera" className="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-muted hover:bg-accent"><X className="size-5" /></Dialog.Close>
          </div>
          <Camera onPhoto={onPhoto} onDone={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Camera({ onPhoto, onDone }: { onPhoto: (photo: string) => Promise<string | void> | void; onDone: () => void }) {
  const video = React.useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = React.useState<"environment" | "user">("environment")
  const [shot, setShot] = React.useState<string | null>(null)
  const [away, setAway] = React.useState(false)
  const [ready, setReady] = React.useState(false)
  const [canFlip, setCanFlip] = React.useState(false)
  const [blocked, setBlocked] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)

  const on = !shot && !away && !blocked

  React.useEffect(() => {
    if (!on) return
    let stream: MediaStream | null = null
    let finished = false
    const stop = () => stream?.getTracks().forEach((track) => track.stop())

    async function start() {
      try {
        if (!navigator.mediaDevices) throw new Error("No camera access")
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } },
        })
        // Closed while the phone was still asking for permission.
        if (finished) return stop()
        if (video.current) {
          video.current.srcObject = stream
          await video.current.play().then(() => { if (!finished) setReady(true) }, () => {})
        }
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!finished) setCanFlip(devices.filter((device) => device.kind === "videoinput").length > 1)
      } catch {
        stop()
        if (!finished) setBlocked(true)
      }
    }
    void start()
    return () => {
      finished = true
      stop()
    }
  }, [on, facing])

  React.useEffect(() => {
    const onChange = () => {
      setReady(false)
      setAway(document.visibilityState === "hidden")
    }
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  }, [])

  function take() {
    const source = video.current
    if (!source?.videoWidth) return
    setError(null)
    setReady(false)
    setShot(shrinkSquare(source, source.videoWidth, source.videoHeight))
    // Off at once, without waiting for the screen to update.
    if (source.srcObject instanceof MediaStream) source.srcObject.getTracks().forEach((track) => track.stop())
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setError(null)
    try {
      setShot(await shrinkFile(file))
    } catch {
      setError("That file couldn't be opened. Try another photo.")
    } finally {
      input.value = "" // lets the same picture be picked again
    }
  }

  async function use() {
    if (!shot) return
    setSaving(true)
    setError(null)
    try {
      const problem = await onPhoto(shot)
      if (problem) setError(problem)
      else onDone()
    } catch {
      setError("The photo wasn't saved. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-square w-full max-w-[min(100%,55dvh)] overflow-hidden rounded-3xl bg-[#0d0d0f] text-white">
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element -- just taken, not on a server
          <img src={shot} alt="The photo you took" className="size-full object-cover" />
        ) : blocked ? (
          <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
            <CameraOff aria-hidden className="size-8" />
            <p className="font-medium">The camera couldn&apos;t be opened</p>
            <p className="text-sm text-white/70">Allow camera access for this app in your phone&apos;s settings, or choose a photo instead.</p>
          </div>
        ) : (
          <>
            <video ref={video} playsInline muted autoPlay onPlaying={() => setReady(true)} aria-label="Camera" className={cn("size-full object-cover", facing === "user" && "-scale-x-100")} />
            {!ready && <Loader2 aria-hidden className="absolute inset-0 m-auto size-8 animate-spin" />}
            {canFlip && (
              <button type="button" aria-label="Switch camera" onClick={() => { setReady(false); setFacing(facing === "user" ? "environment" : "user") }} className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-black/50 active:scale-95">
                <RefreshCcw className="size-5" />
              </button>
            )}
          </>
        )}
      </div>

      {error && <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">{error}</p>}

      {shot ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={saving} onClick={() => { setShot(null); setError(null) }} className={buttonStyles.soft}>Retake</button>
          <button type="button" disabled={saving} onClick={use} className={buttonStyles.primary}>{saving && <Loader2 className="size-4 animate-spin" />}Use photo</button>
        </div>
      ) : (
        <div className="grid gap-2">
          {blocked ? (
            <button type="button" onClick={() => setBlocked(false)} className={buttonStyles.primary}>Try the camera again</button>
          ) : (
            <button type="button" disabled={!ready} onClick={take} className={buttonStyles.primary}>Take photo</button>
          )}
          <label className={cn(buttonStyles.soft, "cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2")}>
            <ImagePlus aria-hidden className="size-4.5" /> Choose from gallery
            <input type="file" accept="image/*" onChange={choose} className="sr-only" />
          </label>
        </div>
      )}
    </div>
  )
}
