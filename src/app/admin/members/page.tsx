import Link from "next/link"
import { Plus } from "lucide-react"
import type { Prisma } from "@prisma/client"
import { ListControls } from "@/components/fit/ListControls"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { buttonStyles, Empty, PageHeader, PersonRow } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { countMembers, MEMBER_FILTERS, memberFilterWhere, memberListSelect, memberSearchWhere, withPhotos, type MemberFilter } from "@/lib/fit/data"
import { expiryStatus, formatDate, todayIn, toYmd } from "@/lib/fit/dates"
import { memberMessage } from "@/lib/fit/messages"
import { formatMoney } from "@/lib/fit/money"
import { displayPhone, whatsappLink } from "@/lib/fit/phone"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Members" }

const PAGE = 50

const ORDER: Record<MemberFilter, Prisma.MemberOrderByWithRelationInput[]> = {
  all: [{ name: "asc" }, { id: "asc" }],
  none: [{ name: "asc" }, { id: "asc" }],
  dues: [{ balanceDue: "desc" }, { id: "asc" }],
  active: [{ expiresOn: "asc" }, { id: "asc" }],
  expiring: [{ expiresOn: "asc" }, { id: "asc" }],
  lapsed: [{ expiresOn: "desc" }, { id: "asc" }],
  expired: [{ expiresOn: "desc" }, { id: "asc" }],
}

export default async function MembersPage({ searchParams }: PageProps<"/admin/members">) {
  const { gymId, gym } = await requireStaff()
  const params = await searchParams
  const show = (typeof params.show === "string" && params.show in MEMBER_FILTERS ? params.show : "all") as MemberFilter
  const query = typeof params.q === "string" ? params.q.trim() : ""
  const limit = Math.min(Math.max(Number(params.limit) || PAGE, PAGE), 1000)
  const today = todayIn(gym.timezone)

  const where: Prisma.MemberWhereInput = { gymId, ...memberFilterWhere(show, today), ...memberSearchWhere(query) }

  const [counts, total, members] = await Promise.all([
    countMembers(gymId, today, query),
    prisma.member.count({ where }),
    prisma.member.findMany({ where, orderBy: ORDER[show], select: memberListSelect, take: limit }).then((rows) => withPhotos(gymId, rows)),
  ])
  const reachOut = show !== "all" && show !== "active"
  const more = new URLSearchParams({ show, ...(query ? { q: query } : {}), limit: String(limit + PAGE) })

  return (
    <Screen className="space-y-4">
      <PageHeader title="Members" action={<Link href="/admin/members/new" className={`${buttonStyles.primary} h-11 px-4`}><Plus className="size-4.5" /> Add</Link>} />
      <ListControls basePath="/admin/members" filters={MEMBER_FILTERS} counts={counts} current={show} query={query} placeholder="Name, phone or member ID" />
      {members.length ? (
        <>
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {members.map((member) => (
              <PersonRow
                key={member.id}
                href={`/admin/members/${member.id}`}
                name={member.name}
                photo={member.photo}
                morph={`member-${member.id}`}
                detail={reachOut && member.lastContactedOn ? `Messaged ${formatDate(toYmd(member.lastContactedOn))}` : member.expiresOn ? `${member.planName} · ${formatDate(toYmd(member.expiresOn))}` : displayPhone(member.phone)}
                pill={show === "dues" ? { label: `Owes ${formatMoney(member.balanceDue)}`, tone: "warn" } : expiryStatus(member.expiresOn, today)}
                action={reachOut && <WhatsAppButton name={member.name} memberId={member.id} href={whatsappLink(member.phone, memberMessage(member, gym.name, today))} />}
              />
            ))}
          </ul>
          {total > members.length && (
            <Link href={`/admin/members?${more}`} scroll={false} className={`${buttonStyles.soft} w-full`}>
              Show more ({total - members.length} left)
            </Link>
          )}
        </>
      ) : query ? (
        <Empty title={`No match for “${query}”`}>
          {show === "all"
            ? <>They may still be a lead. <Link href={`/admin/leads?${new URLSearchParams({ q: query })}`} className="underline underline-offset-4">Search leads</Link></>
            : <Link href={`/admin/members?${new URLSearchParams({ q: query })}`} className="underline underline-offset-4">Search all members</Link>}
        </Empty>
      ) : (
        <Empty title={show === "all" ? "No members yet" : "Nobody here right now"}>
          {show === "all" && <Link href="/admin/members/new" className="underline underline-offset-4">Add your first member</Link>}
        </Empty>
      )}
    </Screen>
  )
}
