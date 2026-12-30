// Photos live in the database as small data URLs. The pages shrink them to
// 160x160 (about 5 KB) first; this limit stops anything larger using up storage.
const MAX_LENGTH = 60_000
const PHOTO = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/

export function isSmallPhoto(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_LENGTH && PHOTO.test(value)
}

export function decodePhoto(value: string): { type: string; bytes: Buffer } | null {
  const match = PHOTO.exec(value)
  return match && { type: match[1], bytes: Buffer.from(match[2], "base64") }
}
