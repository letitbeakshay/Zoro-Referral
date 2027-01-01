import Link from "next/link"
import { ChevronRight, Plus } from "lucide-react"
import { buttonStyles, Empty, PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { gymPlans } from "@/lib/fit/data"
import { formatMoney } from "@/lib/fit/money"
import { planLength } from "@/lib/fit/options"

export const metadata = { title: "Plans" }

export default async function PlansPage() {
  const { gymId } = await requireStaff()
  const plans = await gymPlans(gymId)
  return (
    <Screen className="max-w-2xl space-y-4">
      <PageHeader title="Plans" back="/admin/profile" action={<Link href="/admin/profile/plans/new" prefetch className={`${buttonStyles.primary} h-11 px-4`}><Plus className="size-4.5" /> Add</Link>} />
      {plans.length ? (
        <>
          <p className="text-sm text-muted-foreground">These show when you add or renew a member. Tap one to change it.</p>
          <ul className="space-y-2">
            {plans.map((plan) => (
              <li key={plan.id}>
                <Link href={`/admin/profile/plans/${plan.id}`} prefetch className="flex min-h-17 items-center gap-3 rounded-2xl bg-muted px-4 py-3 transition hover:bg-accent active:scale-[0.99]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{plan.name}</span>
                    <span className="block text-sm text-muted-foreground">{planLength(plan.days)}</span>
                  </span>
                  <span className="font-medium tabular-nums">{plan.amount === null ? "No price" : formatMoney(plan.amount)}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Empty title="No plans yet"><Link href="/admin/profile/plans/new" className="underline underline-offset-4">Add your first plan</Link></Empty>
      )}
    </Screen>
  )
}
