import { NextResponse } from "next/server"
import { requireStaffApi } from "@/lib/fit/auth"
import { toDate, todayIn } from "@/lib/fit/dates"
import { prisma } from "@/lib/prisma"

/**
 * Notes that a WhatsApp was opened. Sent with sendBeacon rather than a server
 * action: phones freeze the page when WhatsApp opens, and an unfinished action
 * would block every tap in the app afterwards.
 */
export async function POST(request: Request) {
  const { staff, denied } = await requireStaffApi()
  if (denied) return denied
  const body = await request.json().catch(() => null)
  const leadId = typeof body?.leadId === "string" ? body.leadId : null
  const memberId = !leadId && typeof body?.memberId === "string" ? body.memberId : null
  const invoice = typeof body?.invoice === "string" ? body.invoice.slice(0, 20) : null
  const { gymId } = staff

  const found = leadId
    ? await prisma.lead.count({ where: { id: leadId, gymId } })
    : memberId
      ? await prisma.member.count({ where: { id: memberId, gymId } })
      : 0
  if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 })

  // Sending an invoice isn't a reminder, so it doesn't rest them on the Home list.
  if (memberId && !invoice) {
    await prisma.member.update({ where: { id: memberId }, data: { lastContactedOn: toDate(todayIn(staff.gym.timezone)) } })
  }
  const text = invoice ? `Sent invoice ${invoice}` : null
  const recent = await prisma.activity.count({
    where: { gymId, leadId, memberId, kind: "whatsapp", body: text, createdAt: { gt: new Date(Date.now() - 3_600_000) } },
  })
  if (!recent) await prisma.activity.create({ data: { gymId, leadId, memberId, kind: "whatsapp", body: text, createdBy: staff.email } })
  return new NextResponse(null, { status: 204 })
}
