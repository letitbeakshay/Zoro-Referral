import Link from "next/link"
import { LogOut } from "lucide-react"
import { SignOutButton } from "@/components/fit/SignOutButton"
import { Empty, PersonRow, Section } from "@/components/fit/ui"
import { requireStaff } from "@/lib/fit/auth"
import { countLeads, countMembers, leadFilterWhere, memberFilterWhere, memberListSelect } from "@/lib/fit/data"
import { EXPIRING_DAYS, expiryStatus, followUpStatus, RECENTLY_EXPIRED_DAYS, todayIn } from "@/lib/fit/dates"
import { displayPhone } from "@/lib/fit/phone"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Home" }

export default async function HomePage() {
  const { gymId, gym } = await requireStaff()
  const today = todayIn(gym.timezone)

  const [members, leads, expiring, due] = await Promise.all([
    countMembers(gymId, today),
    countLeads(gymId, today),
    prisma.member.findMany({
      where: { gymId, ...memberFilterWhere("expiring", today) },
      orderBy: [{ expiresOn: "asc" }, { name: "asc" }],
      select: memberListSelect,
      take: 5,
    }),
    prisma.lead.findMany({
      where: { gymId, ...leadFilterWhere("due", today) },
      orderBy: [{ followUpOn: "desc" }, { createdAt: "desc" }],
      take: 5,
    }),
  ])

  const tiles = [
    { label: "Expiring", detail: `next ${EXPIRING_DAYS} days`, value: members.expiring, href: "/admin/members?show=expiring" },
    { label: "Expired", detail: `last ${RECENTLY_EXPIRED_DAYS} days`, value: members.lapsed, href: "/admin/members?show=lapsed" },
    { label: "Follow-ups", detail: "due now", value: leads.due, href: "/admin/leads?show=due" },
  ]

  return (
    <div className="space-y-8">
      <section className="-mx-4 -mt-4 rounded-b-[2.25rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] px-4 pt-5 pb-4 text-white md:mx-0 md:mt-0 md:rounded-[2.25rem] md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="truncate font-medium">{gym.name}</h1>
          <SignOutButton aria-label="Sign out" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/80 md:hidden">
            <LogOut className="size-4.5" />
          </SignOutButton>
        </div>
        <Link href="/admin/members?show=active" className="block py-8 text-center">
          <span className="block text-sm text-white/65">Active members</span>
          <span className="mt-1 block text-7xl font-medium tracking-tighter tabular-nums">{members.active}</span>
          <span className="mt-1 block text-sm text-white/65">of {members.all} in total</span>
        </Link>
        <div className="grid grid-cols-3 gap-2">
          {tiles.map((tile) => (
            <Link key={tile.label} href={tile.href} className="rounded-3xl border border-white/12 bg-white/6 p-3 transition hover:bg-white/12 min-[400px]:p-4">
              <span className="block text-3xl font-medium tracking-tight tabular-nums">{tile.value}</span>
              <span className="mt-2 block text-sm font-medium">{tile.label}</span>
              <span className="block text-xs text-white/65">{tile.detail}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Section title="Renewals coming up" href="/admin/members?show=expiring">
          {expiring.length ? (
            <ul className="space-y-2">
              {expiring.map((member) => (
                <PersonRow key={member.id} href={`/admin/members/${member.id}`} name={member.name} detail={member.planName ?? ""} pill={expiryStatus(member.expiresOn, today)} />
              ))}
            </ul>
          ) : (
            <Empty title={`Nobody expires in the next ${EXPIRING_DAYS} days`} />
          )}
        </Section>
        <Section title="Leads to call" href="/admin/leads?show=due">
          {due.length ? (
            <ul className="space-y-2">
              {due.map((lead) => (
                <PersonRow key={lead.id} href={`/admin/leads/${lead.id}`} name={lead.name} detail={`${displayPhone(lead.phone)} · ${lead.source}`} pill={followUpStatus(lead.followUpOn, today)} />
              ))}
            </ul>
          ) : (
            <Empty title="No follow-ups due">
              <Link href="/admin/leads/new" className="underline underline-offset-4">Add a lead</Link>
            </Empty>
          )}
        </Section>
      </div>
    </div>
  )
}
