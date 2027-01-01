import { daysBetween, EXPIRING_DAYS, formatDate, RECENTLY_EXPIRED_DAYS, toYmd } from "./dates"
import { formatMoney } from "./money"

type MemberInfo = {
  name: string
  planName: string | null
  expiresOn: Date | null
  balanceDue: { toString(): string }
}

/** The WhatsApp text for a member, chosen from where they are in their membership. */
export function memberMessage(member: MemberInfo, gymName: string, today: string): string {
  const parts = [`Hi ${member.name}, this is ${gymName}.`]
  const end = member.expiresOn && toYmd(member.expiresOn)
  const owes = Number(member.balanceDue) > 0
  const left = end ? daysBetween(today, end) : null

  if (end && left !== null) {
    if (left < -RECENTLY_EXPIRED_DAYS) {
      parts.push("We've missed you at the gym! Would you like to start again? Reply here and we'll help you pick a plan.")
    } else if (left < 0) {
      parts.push(`Your ${member.planName} membership ended on ${formatDate(end)}. Would you like to renew and keep going?`)
    } else if (left <= EXPIRING_DAYS) {
      parts.push(`Your ${member.planName} membership ends ${left === 0 ? "today" : left === 1 ? "tomorrow" : `on ${formatDate(end)}`}. Would you like to renew?`)
    }
  }
  if (owes) parts.push(`A balance of ${formatMoney(member.balanceDue)} is pending on your account. You can pay at the front desk.`)
  return parts.join(" ")
}

export function invoiceMessage(invoice: {
  name: string; planName: string; endsOn: string; total: number; paid: number; balance: number; number: string; url: string; gymName: string
}): string {
  return [
    `Hello ${invoice.name},`,
    "",
    `Your ${invoice.planName} membership is added and runs until ${formatDate(invoice.endsOn)}.`,
    `Amount: ${formatMoney(invoice.total)}`,
    `Paid: ${formatMoney(invoice.paid)}`,
    `Balance: ${formatMoney(invoice.balance)}`,
    "",
    `Your invoice ${invoice.number}:`,
    invoice.url,
    "",
    "Thank you",
    invoice.gymName,
  ].join("\n")
}

export function leadMessage(name: string, gymName: string): string {
  return `Hi ${name}, this is ${gymName}. Thanks for your interest in joining. When would you like to visit?`
}
