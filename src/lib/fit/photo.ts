// Photos live in the database as small data URLs. The pages shrink them to
// about 5 to 11 KB first; this limit stops anything larger using up storage.
const MAX_LENGTH = 60_000
const PHOTO = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/

export function isSmallPhoto(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_LENGTH && PHOTO.test(value)
}

/** Sends a stored photo, kept by the browser for a week. */
export function photoResponse(value: string | null | undefined): Response {
  const photo = value ? decodePhoto(value) : null
  if (!photo) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.type,
      "Cache-Control": "private, max-age=604800",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

function decodePhoto(value: string): { type: string; bytes: Buffer } | null {
  const match = PHOTO.exec(value)
  return match && { type: match[1], bytes: Buffer.from(match[2], "base64") }
}
