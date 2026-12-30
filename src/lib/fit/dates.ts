// Calendar dates are "YYYY-MM-DD" strings in the app and DATE columns in the
// database. Prisma reads DATE as midnight UTC, so all arithmetic is in UTC.

const DAY = 86_400_000

export const EXPIRING_DAYS = 10
export const RECENTLY_EXPIRED_DAYS = 30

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

/** 31 Jan + 1 month is 28 Feb, not 3 March. */
export function addMonths(ymd: string, months: number): string {
  const [y, m, d] = ymd.split("-").map(Number)
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return toYmd(new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))))
}

/** Last valid day of a membership: 9 Dec for 1 month runs to 8 Jan. */
export function membershipEnd(start: string, months: number): string {
  return addDays(addMonths(start, months), -1)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY)
}

export function nextMonday(ymd: string): string {
  const weekday = toDate(ymd).getUTCDay()
  return addDays(ymd, (8 - weekday) % 7 || 7)
}

export function formatDate(ymd: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toDate(ymd))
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
