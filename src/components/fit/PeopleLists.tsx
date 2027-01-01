"use client"

import * as React from "react"
import Link from "next/link"
import { expiryStatus, followUpStatus, formatDate, toYmd } from "@/lib/fit/dates"
import { LEAD_FILTERS, leadFilter, MEMBER_FILTERS, memberFilter, searchPeople, type LeadFilter, type LeadRow, type MemberFilter, type MemberRow } from "@/lib/fit/lists"
import { leadMessage, memberMessage } from "@/lib/fit/messages"
import { formatMoney } from "@/lib/fit/money"
import { INTEREST } from "@/lib/fit/options"
import { displayPhone, whatsappLink } from "@/lib/fit/phone"
import { ListControls, useListView, useSettled } from "./ListControls"
import { buttonStyles, Empty, PersonRow } from "./ui"
import { WhatsAppButton } from "./WhatsAppButton"

const time = (date: Date | null) => date?.getTime() ?? Infinity

/** Rows arrive in name order, which is kept for anyone the chosen filter doesn't separate. */
function sortMembers(filter: MemberFilter, rows: MemberRow[]): MemberRow[] {
  if (filter === "dues") return rows.sort((a, b) => b.balanceDue - a.balanceDue)
  if (filter === "active" || filter === "expiring") return rows.sort((a, b) => time(a.expiresOn) - time(b.expiresOn))
  if (filter === "lapsed" || filter === "expired") return rows.sort((a, b) => time(b.expiresOn) - time(a.expiresOn))
  return rows
}

function useList<Row, Filter extends string>(rows: Row[], filters: Record<Filter, string>, text: string, show: Filter, found: (text: string) => (row: Row) => boolean, passes: (filter: Filter) => (row: Row) => boolean) {
  const matches = rows.filter(found(text))
  const counts = Object.fromEntries((Object.keys(filters) as Filter[]).map((key) => [key, matches.filter(passes(key)).length]))
  return { counts, chosen: matches.filter(passes(show)) }
}

export function MemberList({ members, gymName, today }: { members: MemberRow[]; gymName: string; today: string }) {
  const view = useListView("/admin/members", MEMBER_FILTERS)
  const settled = useSettled(view.text)
  const show = view.show as MemberFilter
  const query = view.text.trim()
  const { counts, chosen } = useList(members, MEMBER_FILTERS, view.text, show, searchPeople, (key) => memberFilter(key, today))
  const shown = sortMembers(show, chosen).slice(0, view.limit)
  const reachOut = show !== "all" && show !== "active"

  return (
    <>
      <ListControls view={view} filters={MEMBER_FILTERS} counts={counts} placeholder="Name, phone or member ID" />
      {shown.length ? (
        <>
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {shown.map((member) => (
              <PersonRow
                key={member.id}
                href={`/admin/members/${member.id}`}
                name={member.name}
                photo={member.photo}
                prefetch={settled}
                detail={reachOut && member.lastContactedOn ? `Messaged ${formatDate(toYmd(member.lastContactedOn))}` : member.expiresOn ? `${member.planName} · ${formatDate(toYmd(member.expiresOn))}` : displayPhone(member.phone)}
                pill={show === "dues" ? { label: `Owes ${formatMoney(member.balanceDue)}`, tone: "warn" } : expiryStatus(member.expiresOn, today)}
                action={reachOut && <WhatsAppButton name={member.name} memberId={member.id} href={whatsappLink(member.phone, memberMessage(member, gymName, today))} />}
              />
            ))}
          </ul>
          <More left={chosen.length - shown.length} onClick={view.more} />
        </>
      ) : query ? (
        <Empty title={`No match for “${query}”`}>
          {show === "all"
            ? <>They may still be a lead. <Link href={`/admin/leads?${new URLSearchParams({ q: query })}`} className="underline underline-offset-4">Search leads</Link></>
            : <button type="button" onClick={() => view.search(view.text)} className="underline underline-offset-4">Search all members</button>}
        </Empty>
      ) : (
        <Empty title={show === "all" ? "No members yet" : "Nobody here right now"}>
          {show === "all" && <Link href="/admin/members/new" className="underline underline-offset-4">Add your first member</Link>}
        </Empty>
      )}
    </>
  )
}

export function LeadList({ leads, gymName, today }: { leads: LeadRow[]; gymName: string; today: string }) {
  const view = useListView("/admin/leads", LEAD_FILTERS)
  const settled = useSettled(view.text)
  const show = view.show as LeadFilter
  const query = view.text.trim()
  const { counts, chosen } = useList(leads, LEAD_FILTERS, view.text, show, searchPeople, (key) => leadFilter(key, today))
  // Newest first, except where a follow-up date says who to call first.
  if (show === "open" || show === "due") chosen.sort((a, b) => (time(a.followUpOn) === time(b.followUpOn) ? 0 : time(a.followUpOn) - time(b.followUpOn)))
  const shown = chosen.slice(0, view.limit)

  return (
    <>
      <ListControls view={view} filters={LEAD_FILTERS} counts={counts} placeholder="Name or phone" />
      {shown.length ? (
        <>
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {shown.map((lead) => (
              <PersonRow
                key={lead.id}
                href={`/admin/leads/${lead.id}`}
                name={lead.name}
                prefetch={settled}
                detail={`${displayPhone(lead.phone)} · ${INTEREST[lead.interest as keyof typeof INTEREST] ?? "Medium"} chance`}
                pill={leadPill(lead, today)}
                action={lead.status === "open" && <WhatsAppButton name={lead.name} leadId={lead.id} href={whatsappLink(lead.phone, leadMessage(lead.name, gymName))} />}
              />
            ))}
          </ul>
          <More left={chosen.length - shown.length} onClick={view.more} />
        </>
      ) : query ? (
        <Empty title={`No match for “${query}”`}>
          {show === "all"
            ? <>They may have joined already. <Link href={`/admin/members?${new URLSearchParams({ q: query })}`} className="underline underline-offset-4">Search members</Link></>
            : <button type="button" onClick={() => view.search(view.text)} className="underline underline-offset-4">Search all leads</button>}
        </Empty>
      ) : (
        <Empty title={show === "due" ? "You're all caught up" : "No leads here yet"}>
          {(show === "open" || show === "all") && <Link href="/admin/leads/new" className="underline underline-offset-4">Add a lead</Link>}
        </Empty>
      )}
    </>
  )
}

export function leadPill(lead: LeadRow, today: string) {
  if (lead.status === "converted") return { label: "Joined", tone: "good" as const }
  if (lead.status === "lost") return { label: "Not interested", tone: "plain" as const }
  return followUpStatus(lead.followUpOn, today)
}

function More({ left, onClick }: { left: number; onClick: () => void }) {
  if (left <= 0) return null
  return <button type="button" onClick={onClick} className={`${buttonStyles.soft} w-full`}>Show more ({left} left)</button>
}
