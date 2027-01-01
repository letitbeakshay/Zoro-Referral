import "server-only"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { LeadFilter, LeadRow, MemberFilter, MemberRow } from "./lists"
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

export const memberListSelect = {
  id: true, name: true, phone: true, membershipId: true, planName: true, expiresOn: true,
  balanceDue: true, lastContactedOn: true,
} satisfies Prisma.MemberSelect

/** One query for every filter's count. Keep the conditions in step with memberFilter() in lists.ts. */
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

/** Every member, by name. The list filters and searches them on the phone. */
export async function listMembers(gymId: string): Promise<MemberRow[]> {
  const rows = await prisma.member.findMany({ where: { gymId }, orderBy: [{ name: "asc" }, { id: "asc" }], select: memberListSelect })
  return withPhotos(gymId, rows.map((row) => ({ ...row, balanceDue: Number(row.balanceDue) })))
}

/** The address of a staff member's own picture, or null. */
export async function staffPhoto(userId: string): Promise<string | null> {
  const [row] = await prisma.$queryRaw<{ version: string | null }[]>`SELECT LEFT(MD5(avatar), 8) AS version FROM gym_staff WHERE user_id = ${userId}`
  return row?.version ? `/api/admin/profile/photo?v=${row.version}` : null
}

// Plans --------------------------------------------------------------------

export type GymPlan = { id: string; name: string; days: number; amount: number | null }

/** The plans this gym sells, shortest first. Managed in Profile. */
export async function gymPlans(gymId: string): Promise<GymPlan[]> {
  const plans = await prisma.plan.findMany({
    where: { gymId },
    orderBy: [{ days: "asc" }, { amount: "asc" }, { name: "asc" }],
    select: { id: true, name: true, days: true, amount: true },
  })
  return plans.map((plan) => ({ ...plan, amount: plan.amount && Number(plan.amount) }))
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

/** Every lead, newest first. The list filters and searches them on the phone. */
export async function listLeads(gymId: string): Promise<LeadRow[]> {
  return prisma.lead.findMany({
    where: { gymId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, name: true, phone: true, interest: true, status: true, followUpOn: true },
  })
}

export function dueLeadsWhere(today: string): Prisma.LeadWhereInput {
  return { status: "open", followUpOn: { lte: toDate(today) } }
}

export async function countLeads(gymId: string, today: string) {
  const [row] = await prisma.$queryRaw<Record<LeadFilter, number>[]>`
    SELECT COUNT(*)::int AS "all",
           (COUNT(*) FILTER (WHERE status = 'open'))::int AS open,
           (COUNT(*) FILTER (WHERE status = 'open' AND follow_up_on <= ${today}::date))::int AS due,
           (COUNT(*) FILTER (WHERE status = 'converted'))::int AS converted,
           (COUNT(*) FILTER (WHERE status = 'lost'))::int AS lost
    FROM leads WHERE gym_id = ${gymId}`
  return row
}
