import "server-only"
import { prisma } from "@/lib/prisma"
import { formatDate, formatMoment, toYmd } from "./dates"
import { formatMoney } from "./money"

export type Entry = { id: string; kind: string; text: string; when: string; by: string | null; removable: boolean }

type Row = { id: string; kind: string; body: string | null; createdBy: string; createdAt: Date }

const SHOWN = 100

function fromActivity(row: Row, timezone: string) {
  const text = row.body ?? "Opened a WhatsApp message"
  return {
    at: row.createdAt,
    entry: { id: row.id, kind: row.kind, text, when: formatMoment(row.createdAt, timezone), by: row.createdBy, removable: row.kind !== "event" },
  }
}

const newestFirst = (items: { at: Date; entry: Entry }[]) =>
  items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, SHOWN).map((item) => item.entry)

export async function leadTimeline(gymId: string, lead: { id: string; createdAt: Date }, timezone: string): Promise<Entry[]> {
  const rows = await prisma.activity.findMany({ where: { gymId, leadId: lead.id }, orderBy: { createdAt: "desc" }, take: SHOWN })
  return newestFirst([
    ...rows.map((row) => fromActivity(row, timezone)),
    { at: lead.createdAt, entry: { id: "added", kind: "event", text: "Lead added", when: formatMoment(lead.createdAt, timezone), by: null, removable: false } },
  ])
}

/** Includes what was said while they were still a lead, and every payment. */
export async function memberTimeline(gymId: string, memberId: string, timezone: string): Promise<Entry[]> {
  const [rows, payments] = await Promise.all([
    prisma.activity.findMany({
      where: { gymId, OR: [{ memberId }, { lead: { convertedMemberId: memberId } }] },
      orderBy: { createdAt: "desc" },
      take: SHOWN,
    }),
    prisma.payment.findMany({
      where: { gymId, memberId },
      orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
      take: SHOWN,
      include: { membership: { select: { planName: true } } },
    }),
  ])
  return newestFirst([
    ...rows.map((row) => fromActivity(row, timezone)),
    ...payments.map((payment) => {
      const day = toYmd(payment.paidOn)
      // Imported payments were saved long after the day they were made.
      const live = Math.abs(payment.createdAt.getTime() - payment.paidOn.getTime()) < 2 * 86_400_000
      const what = payment.kind === "balance" ? "towards the balance" : payment.kind === "registration" ? "for registration" : `for ${payment.membership?.planName ?? "a membership"}`
      return {
        at: live ? payment.createdAt : payment.paidOn,
        entry: {
          id: payment.id, kind: "payment", by: null, removable: false,
          text: `${formatMoney(payment.amount)} received ${what}${payment.method ? ` (${payment.method})` : ""}`,
          when: live ? formatMoment(payment.createdAt, timezone) : formatDate(day),
        },
      }
    }),
  ])
}
