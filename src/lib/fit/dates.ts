// Calendar dates are "YYYY-MM-DD" strings in the app and DATE columns in the
// database. Prisma reads DATE as midnight UTC, so all arithmetic is in UTC.

const DAY = 86_400_000

export const EXPIRING_DAYS = 10
export const RECENTLY_EXPIRED_DAYS = 30
/** After a WhatsApp, a member stays off the Home list for this many days. */
export const CONTACT_PAUSE_DAYS = 3

export function todayIn(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date())
}

export function toDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`)
}

export function toYmd(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function isYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = toDate(value)
  return !Number.isNaN(date.getTime()) && toYmd(date) === value
}

export function addDays(ymd: string, days: number): string {
  return toYmd(new Date(toDate(ymd).getTime() + days * DAY))
}

/** Last valid day of a membership. The first day counts: 30 days from 1 June ends 30 June. */
export function membershipEnd(start: string, days: number): string {
  return addDays(start, days - 1)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY)
}

export function nextMonday(ymd: string): string {
  const weekday = toDate(ymd).getUTCDay()
  return addDays(ymd, (8 - weekday) % 7 || 7)
}

// Written out because phones and the server disagree on some ("Sep", "Sept").
// Text that differs makes React rebuild the whole page as it opens.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export function formatDate(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number)
  return `${day} ${MONTHS[month - 1].slice(0, 3)} ${year}`
}

/** A moment in the gym's own time, like "1 Jan, 6:23 pm". Shows the year if it isn't this one. */
export function formatMoment(date: Date, timezone: string): string {
  const year = (d: Date) => new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: timezone }).format(d)
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: year(date) === year(new Date()) ? undefined : "numeric",
    hour: "numeric", minute: "2-digit", hour12: true, timeZone: timezone,
  }).format(date).replace("Sept", "Sep")
}

/** "2026-12" becomes "December 2026", or "Dec" when short. */
export function formatMonth(month: string, short = false): string {
  const [year, number] = month.split("-").map(Number)
  const name = MONTHS[number - 1]
  return short ? name.slice(0, 3) : `${name} ${year}`
}

export type Tone = "good" | "warn" | "bad" | "plain"

export function expiryStatus(expiresOn: Date | null, today: string): { label: string; tone: Tone } {
  if (!expiresOn) return { label: "No plan", tone: "plain" }
  const left = daysBetween(today, toYmd(expiresOn))
  if (left < 0) return { label: left === -1 ? "Expired yesterday" : `Expired ${-left} days ago`, tone: "bad" }
  if (left === 0) return { label: "Expires today", tone: "warn" }
  if (left === 1) return { label: "Expires tomorrow", tone: "warn" }
  if (left <= EXPIRING_DAYS) return { label: `${left} days left`, tone: "warn" }
  return { label: "Active", tone: "good" }
}

export function followUpStatus(followUpOn: Date | null, today: string): { label: string; tone: Tone } {
  if (!followUpOn) return { label: "No follow-up set", tone: "plain" }
  const ymd = toYmd(followUpOn)
  const left = daysBetween(today, ymd)
  if (left < 0) return { label: left === -1 ? "1 day late" : `${-left} days late`, tone: "bad" }
  if (left === 0) return { label: "Follow up today", tone: "warn" }
  if (left === 1) return { label: "Follow up tomorrow", tone: "plain" }
  return { label: `Follow up ${formatDate(ymd)}`, tone: "plain" }
}
