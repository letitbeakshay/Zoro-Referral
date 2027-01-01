// Runs in the browser, before a photo is sent.

/** Sharp at the largest size the app shows a photo, on the densest phone screens. */
const SIZE = 240
/** About 11 KB once saved: 1,000 members fit in roughly 15 MB. */
const MAX_CHARS = 15_000

/** Crops to a centred square and shrinks it. Returns a small JPEG data URL. */
export function shrinkSquare(source: CanvasImageSource, width: number, height: number): string {
  let side = Math.min(width, height)
  if (!side) throw new Error("Nothing to read")
  let from = source
  let x = (width - side) / 2
  let y = (height - side) / 2

  // Halving step by step keeps edges clear; one big jump skips pixels and looks rough.
  for (;;) {
    const next = Math.max(SIZE, Math.ceil(side / 2))
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = next
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("No canvas")
    ctx.imageSmoothingQuality = "high"
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, next, next)
    ctx.drawImage(from, x, y, side, side, 0, 0, next, next)
    if (next === SIZE) {
      let photo = ""
      for (const quality of [0.82, 0.74, 0.64, 0.52, 0.4]) {
        photo = canvas.toDataURL("image/jpeg", quality)
        if (photo.length <= MAX_CHARS) break
      }
      return photo
    }
    from = canvas
    side = next
    x = y = 0
  }
}

export async function shrinkFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return shrinkSquare(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}
