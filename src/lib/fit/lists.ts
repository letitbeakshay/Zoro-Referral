// Filters and search for the member and lead lists. The whole list is on the
// phone already, so this runs there and answers as fast as someone can type.
import { addDays, EXPIRING_DAYS, RECENTLY_EXPIRED_DAYS, toDate } from "./dates"

export type MemberRow = {
  id: string
  name: string
  phone: string
  membershipId: string | null
  planName: string | null
  expiresOn: Date | null
  balanceDue: number
  lastContactedOn: Date | null
  photo: string | null
}

export type LeadRow = {
  id: string
  name: string
  phone: string
  interest: string
  status: string
  followUpOn: Date | null
}

export const MEMBER_FILTERS = {
  all: "All",
  active: "Active",
  expiring: "Expiring soon",
  dues: "To collect",
  lapsed: "Just expired",
  expired: "Expired earlier",
  none: "No plan",
} as const
export type MemberFilter = keyof typeof MEMBER_FILTERS

/** Keep in step with countMembers() in data.ts, which counts these for Home. */
export function memberFilter(filter: MemberFilter, today: string): (member: MemberRow) => boolean {
  const now = toDate(today)
  const soon = toDate(addDays(today, EXPIRING_DAYS))
  const recent = toDate(addDays(today, -RECENTLY_EXPIRED_DAYS))
  switch (filter) {
    case "all": return () => true
    case "active": return ({ expiresOn }) => expiresOn !== null && expiresOn >= now
    case "expiring": return ({ expiresOn }) => expiresOn !== null && expiresOn >= now && expiresOn <= soon
    case "dues": return ({ balanceDue }) => balanceDue > 0
    case "lapsed": return ({ expiresOn }) => expiresOn !== null && expiresOn >= recent && expiresOn < now
    case "expired": return ({ expiresOn }) => expiresOn !== null && expiresOn < recent
    case "none": return ({ expiresOn }) => expiresOn === null
  }
}

export const LEAD_FILTERS = {
  all: "All",
  open: "Open",
  due: "Due now",
  converted: "Joined",
  lost: "Not interested",
} as const
export type LeadFilter = keyof typeof LEAD_FILTERS

/** Keep in step with countLeads() in data.ts. */
export function leadFilter(filter: LeadFilter, today: string): (lead: LeadRow) => boolean {
  const now = toDate(today)
  if (filter === "all") return () => true
  if (filter === "due") return ({ status, followUpOn }) => status === "open" && followUpOn !== null && followUpOn <= now
  return ({ status }) => status === filter
}

/**
 * Finds people by the words of their name in any order, part of their phone
 * number however it is typed, or their member ID.
 */
export function searchPeople(query: string): (person: { name: string; phone: string; membershipId?: string | null }) => boolean {
  const text = query.trim().toLowerCase()
  if (!text) return () => true
  const words = text.split(/\s+/)
  let digits = text.replace(/\D/g, "")
  const looksLikePhone = digits.length >= 3 && /^[\d\s+()-]+$/.test(text)
  if (text.startsWith("+91")) digits = digits.slice(2)
  else if (digits.length > 10) digits = digits.slice(-10)
  else if (digits.startsWith("0")) digits = digits.slice(1)

  return ({ name, phone, membershipId }) => {
    const lower = name.toLowerCase()
    return words.every((word) => lower.includes(word))
      || Boolean(membershipId?.toLowerCase().includes(text))
      || (looksLikePhone && digits !== "" && phone.includes(digits))
  }
}
