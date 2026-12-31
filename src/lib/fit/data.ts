import "server-only"
import { Prisma } from "@prisma/client"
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

/** One query for every filter's count. Keep the conditions in step with memberFilterWhere(). */
export async function countMembers(gymId: string, today: string) {
  const soon = addDays(today, EXPIRING_DAYS)
  const recent = addDays(today, -RECENTLY_EXPIRED_DAYS)
  const [row] = await prisma.$queryRaw<(Record<MemberFilter, number> & { owed: number })[]>`
    SELECT COUNT(*)::int AS "all",
           (COUNT(*) FILTER (WHERE expires_on >= ${today}::date))::int AS active,
           (COUNT(*) FILTER (WHERE expires_on BETWEEN ${today}::date AND ${soon}::date))::int AS expiring,
           (COUNT(*) FILTER (WHERE balance_due > 0))::int AS dues,
           (COUNT(*) FILTER (WHERE expires_on >= ${recent}::date AND expires_on < ${today}::date))::int AS lapsed,
           (COUNT(*) FILTER (WHERE expires_on < ${recent}::date))::int AS expired,
           (COUNT(*) FILTER (WHERE expires_on IS NULL))::int AS none,
           COALESCE(SUM(balance_due), 0)::float8 AS owed
    FROM members WHERE gym_id = ${gymId}`
  return row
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
  if (!members.length) return []
  // Browsers keep photos for a week, so the URL changes when the photo does.
  const rows = await prisma.$queryRaw<{ id: string; version: string }[]>`
    SELECT id, LEFT(MD5(avatar), 8) AS version FROM members
    WHERE gym_id = ${gymId} AND avatar IS NOT NULL AND id IN (${Prisma.join(members.map((m) => m.id))})`
  const versions = new Map(rows.map((row) => [row.id, row.version]))
  return members.map((m) => {
    const version = versions.get(m.id)
    return { ...m, photo: version ? `/api/admin/members/${m.id}/photo?v=${version}` : null }
  })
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
  const [row] = await prisma.$queryRaw<Record<LeadFilter, number>[]>`
    SELECT (COUNT(*) FILTER (WHERE status = 'open'))::int AS open,
           (COUNT(*) FILTER (WHERE status = 'open' AND follow_up_on <= ${today}::date))::int AS due,
           (COUNT(*) FILTER (WHERE status = 'converted'))::int AS converted,
           (COUNT(*) FILTER (WHERE status = 'lost'))::int AS lost
    FROM leads WHERE gym_id = ${gymId}`
  return row
}

/** Matches names, member IDs, and phone numbers typed with spaces or +91. */
export function searchTerms(query: string): { text: string; digits: string | null } {
  const text = query.trim()
  const digits = text.replace(/\D/g, "")
  const looksLikePhone = digits.length >= 3 && /^[\d\s+()-]+$/.test(text)
  if (!looksLikePhone) return { text, digits: null }
  return { text, digits: digits.length > 10 ? digits.slice(-10) : digits }
}
