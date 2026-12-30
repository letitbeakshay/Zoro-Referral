import "server-only"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { addDays, CONTACT_PAUSE_DAYS, EXPIRING_DAYS, RECENTLY_EXPIRED_DAYS, toDate } from "./dates"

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
  dues: "To collect",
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
    case "dues": return { balanceDue: { gt: 0 } }
    case "lapsed": return { expiresOn: { gte: recent, lt: now } }
    case "expired": return { expiresOn: { lt: recent } }
    case "none": return { expiresOn: null }
  }
}

export const memberListSelect = {
  id: true, name: true, phone: true, membershipId: true, planName: true, expiresOn: true,
  balanceDue: true, lastContactedOn: true,
} satisfies Prisma.MemberSelect

export async function countMembers(gymId: string, today: string) {
  const keys = Object.keys(MEMBER_FILTERS) as MemberFilter[]
  const counts = await Promise.all(
    keys.map((key) => prisma.member.count({ where: { gymId, ...memberFilterWhere(key, today) } }))
  )
  return Object.fromEntries(keys.map((key, i) => [key, counts[i]])) as Record<MemberFilter, number>
}

/** Members near their expiry date, or recently past it, whom nobody has messaged lately. */
export function renewalQueueWhere(today: string): Prisma.MemberWhereInput {
  return {
    expiresOn: { gte: toDate(addDays(today, -RECENTLY_EXPIRED_DAYS)), lte: toDate(addDays(today, EXPIRING_DAYS)) },
    ...notContactedLately(today),
  }
}

export function duesQueueWhere(today: string): Prisma.MemberWhereInput {
  return { balanceDue: { gt: 0 }, ...notContactedLately(today) }
}

function notContactedLately(today: string): Prisma.MemberWhereInput {
  return { OR: [{ lastContactedOn: null }, { lastContactedOn: { lte: toDate(addDays(today, -CONTACT_PAUSE_DAYS)) } }] }
}

/** Adds a photo URL to each member who has one, without loading the photos themselves. */
export async function withPhotos<T extends { id: string }>(gymId: string, members: T[]) {
  const rows = await prisma.member.findMany({
    where: { gymId, id: { in: members.map((m) => m.id) }, avatar: { not: null } },
    select: { id: true },
  })
  const ids = new Set(rows.map((row) => row.id))
  return members.map((m) => ({ ...m, photo: ids.has(m.id) ? `/api/admin/members/${m.id}/photo` : null }))
}

export type UsualPlan = { name: string; days: number; amount: number | null }

/**
 * The gym's most used plans, each with its usual length and price. On a tie the
 * longer and dearer one wins: the others are often replaced plans or part payments.
 */
export async function usualPlans(gymId: string): Promise<UsualPlan[]> {
  return prisma.$queryRaw<UsualPlan[]>`
    SELECT plan_name AS name,
           mode() WITHIN GROUP (ORDER BY ends_on - starts_on + 1 DESC)::int AS days,
           (mode() WITHIN GROUP (ORDER BY amount DESC) FILTER (WHERE amount > 0))::float8 AS amount
    FROM memberships WHERE gym_id = ${gymId}
    GROUP BY plan_name ORDER BY COUNT(*) DESC, plan_name LIMIT 8`
}

// Money --------------------------------------------------------------------

export type MonthTotal = { month: string; total: number }

/** Money received in each of the last 12 months, oldest first, as "YYYY-MM". */
export async function monthlyMoney(gymId: string, today: string): Promise<MonthTotal[]> {
  return prisma.$queryRaw<MonthTotal[]>`
    SELECT to_char(m, 'YYYY-MM') AS month, COALESCE(SUM(p.amount), 0)::float8 AS total
    FROM generate_series(date_trunc('month', ${today}::date::timestamp) - interval '11 months',
                         date_trunc('month', ${today}::date::timestamp), interval '1 month') AS m
    LEFT JOIN payments p ON p.gym_id = ${gymId} AND p.paid_on >= m::date AND p.paid_on < (m + interval '1 month')::date
    GROUP BY m ORDER BY m`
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
