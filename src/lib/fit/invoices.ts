import "server-only"
import { headers } from "next/headers"
import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { PUBLIC_GYM_ID } from "./auth"

type Tx = Prisma.TransactionClient

export function invoiceNumber(number: number): string {
  return `INV-${String(number).padStart(4, "0")}`
}

/** The link a member opens. Works signed out; the id can't be guessed. */
export async function invoiceUrl(id: string): Promise<string> {
  const list = await headers()
  return `${list.get("x-forwarded-proto") ?? "https"}://${list.get("host")}/i/${id}`
}

/** Bills a membership. Numbers start at 1 in each gym; the lock stops two sales sharing one. */
export async function issueInvoice(tx: Tx, membershipId: string, sale: { paid: Prisma.Decimal; due: Prisma.Decimal; method: string | null; issuedOn: Date }) {
  const { member, ...membership } = await tx.membership.findUniqueOrThrow({ where: { id: membershipId }, include: { member: true } })
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`invoice:${membership.gymId}`}))`
  const { _max } = await tx.invoice.aggregate({ where: { gymId: membership.gymId }, _max: { number: true } })
  return tx.invoice.create({
    data: {
      gymId: membership.gymId,
      number: (_max.number ?? 0) + 1,
      memberId: member.id,
      membershipId,
      billName: member.name,
      billPhone: member.phone,
      billMemberId: member.membershipId,
      planName: membership.planName,
      startsOn: membership.startsOn,
      endsOn: membership.endsOn,
      total: sale.paid.plus(sale.due),
      due: sale.due,
      method: sale.method,
      issuedOn: sale.issuedOn,
    },
  })
}

/**
 * What is left on each invoice now. Payments clear the oldest invoice first, so
 * whatever the member still owes belongs to the newest ones.
 */
export function invoiceBalances(invoices: { id: string; number: number; due: Prisma.Decimal; cancelledAt: Date | null }[], owes: Prisma.Decimal): Map<string, Prisma.Decimal> {
  let left = owes
  const balances = new Map<string, Prisma.Decimal>()
  for (const invoice of [...invoices].sort((a, b) => b.number - a.number)) {
    if (invoice.cancelledAt) continue
    const balance = Prisma.Decimal.min(invoice.due, left)
    balances.set(invoice.id, balance)
    left = left.minus(balance)
  }
  return balances
}

/** Everything needed to show an invoice. Pass gymId for staff; the public page goes by the secret id alone. */
export async function loadInvoice(id: string, gymId?: string) {
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...(gymId ? { gymId } : {}) },
    include: {
      gym: { select: { id: true, name: true, invoiceName: true, phone: true, address: true } },
      member: { select: { name: true, phone: true, balanceDue: true, invoices: { select: { id: true, number: true, due: true, cancelledAt: true } } } },
    },
  })
  if (!invoice) return null
  const { gym, member } = invoice
  return {
    invoice,
    member,
    balance: Number(invoiceBalances(member.invoices, member.balanceDue).get(id) ?? 0),
    gym: { ...gym, logo: gym.id === PUBLIC_GYM_ID ? "/logo-small.png" : null },
  }
}
