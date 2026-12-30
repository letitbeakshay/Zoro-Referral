import Link from "next/link"
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react"
import { deletePayment } from "@/app/admin/actions"
import { ActionButton } from "@/components/fit/ActionForm"
import { AnimatedNumber } from "@/components/fit/AnimatedNumber"
import { LazyMoneyChart } from "@/components/fit/LazyMoneyChart"
import { Screen } from "@/components/fit/Screen"
import { Avatar, Empty, PageHeader, Section } from "@/components/fit/ui"
import { requireStaff } from "@/lib/fit/auth"
import { monthlyMoney } from "@/lib/fit/data"
import { formatDate, formatMonth, toDate, todayIn, toYmd } from "@/lib/fit/dates"
import { formatMoney } from "@/lib/fit/money"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Money" }

const KIND: Record<string, string> = { balance: "Balance payment", registration: "Registration fee" }

export default async function MoneyPage({ searchParams }: PageProps<"/admin/money">) {
  const { gymId, gym } = await requireStaff()
  const { month: asked } = await searchParams
  const months = await monthlyMoney(gymId, todayIn(gym.timezone))
  const found = months.findIndex((row) => row.month === asked)
  const index = found < 0 ? months.length - 1 : found
  const { month, total } = months[index]

  const from = toDate(`${month}-01`)
  const until = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1))
  const payments = await prisma.payment.findMany({
    where: { gymId, paidOn: { gte: from, lt: until } },
    orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    include: { member: { select: { id: true, name: true } }, membership: { select: { planName: true } } },
  })

  const step = (to: number, label: string, icon: React.ReactNode) =>
    months[to] ? (
      <Link href={`/admin/money?month=${months[to].month}`} replace scroll={false} aria-label={label} className="flex size-11 items-center justify-center rounded-full bg-background hover:bg-accent">{icon}</Link>
    ) : (
      <span className="size-11" />
    )

  return (
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Money" back="/admin/dashboard" />
      <section className="space-y-5 rounded-[2rem] bg-muted p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          {step(index - 1, "Previous month", <ChevronLeft className="size-5" />)}
          <div className="text-center">
            <h2 className="text-sm text-muted-foreground">Received in {formatMonth(month)}</h2>
            <p className="text-4xl font-medium tracking-tight"><AnimatedNumber id="money" value={total} format="money" /></p>
          </div>
          {step(index + 1, "Next month", <ChevronRight className="size-5" />)}
        </div>
        <LazyMoneyChart data={months} selected={month} />
      </section>

      <Section title={`Payments${payments.length ? ` (${payments.length})` : ""}`}>
        {payments.length ? (
          <ul className="space-y-2">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-center rounded-2xl bg-muted">
                <Link href={`/admin/members/${payment.member.id}`} transitionTypes={["nav-forward"]} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 hover:bg-accent">
                  <Avatar name={payment.member.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{payment.member.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">{payment.membership?.planName ?? KIND[payment.kind] ?? "Payment"} · {formatDate(toYmd(payment.paidOn))}</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatMoney(payment.amount)}</span>
                </Link>
                {payment.kind === "balance" && (
                  <ActionButton action={deletePayment.bind(null, payment.id)} confirm={`Remove this ${formatMoney(payment.amount)} payment? It goes back on ${payment.member.name}'s balance.`} done="Payment removed" aria-label={`Remove payment from ${payment.member.name}`} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-bad">
                    <Trash2 className="size-4.5" />
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={`No payments in ${formatMonth(month)}`} />
        )}
      </Section>
    </Screen>
  )
}
