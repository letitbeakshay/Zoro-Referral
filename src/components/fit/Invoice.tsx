import type { Invoice as InvoiceRow } from "@prisma/client"
import { formatDate, toYmd } from "@/lib/fit/dates"
import { invoiceNumber } from "@/lib/fit/invoices"
import { formatMoney } from "@/lib/fit/money"
import { displayPhone } from "@/lib/fit/phone"

/** The invoice as the member sees it, on screen and on paper. */
export function Invoice({ invoice, balance, gym }: {
  invoice: InvoiceRow
  balance: number
  gym: { name: string; invoiceName: string | null; phone: string | null; address: string | null; logo: string | null }
}) {
  const name = gym.invoiceName ?? gym.name
  const total = Number(invoice.total)
  const line = "flex justify-between gap-4"
  return (
    <article className="relative overflow-hidden rounded-3xl border border-border bg-white p-5 text-[#0d0d0f] sm:p-8 print:rounded-none print:border-0 print:p-0">
      <header className="flex items-center gap-4">
        {gym.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- small static logo
          <img src={gym.logo} alt="" className="size-16 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#0d0d0f] text-xl font-medium text-white">{name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>
        )}
        <div className="min-w-0">
          <p className="text-xl font-semibold tracking-tight break-words">{name}</p>
          {gym.address && <p className="text-sm break-words text-muted-foreground">{gym.address}</p>}
          {gym.phone && <p className="text-sm text-muted-foreground tabular-nums">{displayPhone(gym.phone)}</p>}
        </div>
      </header>

      {invoice.cancelledAt && <p className="mt-6 rounded-2xl bg-bad-soft px-4 py-3 text-center font-semibold text-bad">Cancelled</p>}

      <div className="mt-7 grid grid-cols-2 gap-4 text-sm">
        <div className="min-w-0">
          <p className="text-muted-foreground">Bill to</p>
          <p className="mt-0.5 font-medium break-words">{invoice.billName}</p>
          <p className="tabular-nums">{displayPhone(invoice.billPhone)}</p>
          {invoice.billMemberId && <p>{invoice.billMemberId}</p>}
        </div>
        <div className="text-right">
          <p className="text-muted-foreground">Invoice no.</p>
          <p className="mt-0.5 font-medium tabular-nums">{invoiceNumber(invoice.number)}</p>
          <p className="mt-2 text-muted-foreground">Date</p>
          <p className="mt-0.5 font-medium">{formatDate(toYmd(invoice.issuedOn))}</p>
        </div>
      </div>

      <div className="mt-7 border-y border-border py-4">
        <div className={line}>
          <p className="min-w-0 font-medium break-words">Membership: {invoice.planName}</p>
          <p className="shrink-0 font-medium tabular-nums">{formatMoney(total)}</p>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{formatDate(toYmd(invoice.startsOn))} to {formatDate(toYmd(invoice.endsOn))}</p>
      </div>

      <div className="mt-4 space-y-2 tabular-nums">
        <div className={line}><span className="text-muted-foreground">Total</span><span className="font-medium">{formatMoney(total)}</span></div>
        <div className={line}><span className="text-muted-foreground">Paid{invoice.method && balance === Number(invoice.due) && ` (${invoice.method})`}</span><span className="font-medium">{formatMoney(total - balance)}</span></div>
        <div className={`${line} border-t border-border pt-3 text-lg`}><span className="font-medium">Balance</span><span className="font-semibold">{formatMoney(balance)}</span></div>
      </div>

      <p className="mt-8 text-center text-sm text-muted-foreground">Thank you for training with us.</p>
    </article>
  )
}
