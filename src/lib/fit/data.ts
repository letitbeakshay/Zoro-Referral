import "server-only"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { addDays, EXPIRING_DAYS, RECENTLY_EXPIRED_DAYS, toDate } from "./dates"

type Tx = Prisma.TransactionClient

/**
 * Next free ZR code. Takes a lock held until the transaction ends, so two
 * people registering at once cannot be given the same code.
 */
export async function nextReferralCode(tx: Tx): Promise<string> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('referral_code'))`
  const [{ max }] = await tx.$queryRaw<{ max: number | null }[]>`
    SELECT MAX(SUBSTRING(referral_code FROM '^ZR([0-9]{1,8})$')::int) AS max FROM members`
  return `ZR${Math.max(max ?? 0, 1000) + 1}`
}

/** Call after any change to a member's memberships. */
export async function syncMemberExpiry(tx: Tx, memberId: string) {
  const latest = await tx.membership.findFirst({
    where: { memberId },
    orderBy: [{ endsOn: "desc" }, { createdAt: "desc" }],
  })
  await tx.member.update({
    where: { id: memberId },
    data: { planName: latest?.planName ?? null, expiresOn: latest?.endsOn ?? null },
  })
}

// Members ------------------------------------------------------------------

export const MEMBER_FILTERS = {
  all: "All",
  active: "Active",
  expiring: "Expiring soon",
  lapsed: "Just expired",
  expired: "Expired earlier",
  none: "No plan",
} as const
export type MemberFilter = keyof typeof MEMBER_FILTERS

export function memberFilterWhere(filter: MemberFilter, today: string): Prisma.MemberWhereInput {
  const now = toDate(today)
  const recent = toDate(addDays(today, -RECENTLY_EXPIRED_DAYS))
  switch (filter) {
    case "all": return {}
    case "active": return { expiresOn: { gte: now } }
    case "expiring": return { expiresOn: { gte: now, lte: toDate(addDays(today, EXPIRING_DAYS)) } }
    case "lapsed": return { expiresOn: { gte: recent, lt: now } }
    case "expired": return { expiresOn: { lt: recent } }
    case "none": return { expiresOn: null }
  }
}

export const memberListSelect = {
  id: true, name: true, phone: true, membershipId: true, planName: true, expiresOn: true,
} satisfies Prisma.MemberSelect

export async function countMembers(gymId: string, today: string) {
  const keys = Object.keys(MEMBER_FILTERS) as MemberFilter[]
  const counts = await Promise.all(
    keys.map((key) => prisma.member.count({ where: { gymId, ...memberFilterWhere(key, today) } }))
  )
  return Object.fromEntries(keys.map((key, i) => [key, counts[i]])) as Record<MemberFilter, number>
}

/** Plan names this gym has used most, offered as shortcuts in the plan field. */
export async function usualPlans(gymId: string): Promise<string[]> {
  const rows = await prisma.membership.groupBy({
    by: ["planName"],
    where: { gymId },
    _count: { planName: true },
    orderBy: { _count: { planName: "desc" } },
    take: 8,
  })
  return rows.map((row) => row.planName)
}

// Leads --------------------------------------------------------------------

export const LEAD_FILTERS = {
  open: "Open",
  due: "Due now",
  converted: "Joined",
  lost: "Not interested",
} as const
export type LeadFilter = keyof typeof LEAD_FILTERS

export function leadFilterWhere(filter: LeadFilter, today: string): Prisma.LeadWhereInput {
  if (filter === "due") return { status: "open", followUpOn: { lte: toDate(today) } }
  return { status: filter }
}

export async function countLeads(gymId: string, today: string) {
  const keys = Object.keys(LEAD_FILTERS) as LeadFilter[]
  const counts = await Promise.all(
    keys.map((key) => prisma.lead.count({ where: { gymId, ...leadFilterWhere(key, today) } }))
  )
  return Object.fromEntries(keys.map((key, i) => [key, counts[i]])) as Record<LeadFilter, number>
}

/** Matches names, member IDs, and phone numbers typed with spaces or +91. */
export function searchTerms(query: string): { text: string; digits: string | null } {
  const text = query.trim()
  const digits = text.replace(/\D/g, "")
  const looksLikePhone = digits.length >= 3 && /^[\d\s+()-]+$/.test(text)
  if (!looksLikePhone) return { text, digits: null }
  return { text, digits: digits.length > 10 ? digits.slice(-10) : digits }
}
