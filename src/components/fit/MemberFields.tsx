import type { Member } from "@prisma/client"
import { toYmd } from "@/lib/fit/dates"
import { BLOOD_GROUPS, GENDERS } from "@/lib/fit/options"
import { Choice, Field, TextArea } from "./ui"

type Values = Partial<Pick<Member, "name" | "phone" | "email" | "membershipId" | "gender" | "dateOfBirth" | "joinedOn" | "bloodGroup" | "notes">>

export function MemberBasics({ member }: { member?: Values }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field label="Name" name="name" defaultValue={member?.name} autoComplete="off" />
      <Field label="Phone" name="phone" type="tel" defaultValue={member?.phone} placeholder="98765 43210" autoComplete="off" />
    </div>
  )
}

export function MemberExtras({ member }: { member?: Values }) {
  return (
    <>
      <Choice label="Gender" name="gender" defaultValue={member?.gender ?? ""} options={{ ...GENDERS, "": "Not set" }} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Member ID" hint="optional" name="membershipId" defaultValue={member?.membershipId ?? ""} autoComplete="off" />
        <Field label="Email" hint="optional" name="email" type="email" defaultValue={member?.email ?? ""} autoComplete="off" />
        <Field label="Date of birth" hint="optional" name="dateOfBirth" type="date" defaultValue={member?.dateOfBirth ? toYmd(member.dateOfBirth) : ""} />
        <Field label="Joined on" hint="optional" name="joinedOn" type="date" defaultValue={member?.joinedOn ? toYmd(member.joinedOn) : ""} />
      </div>
      <Choice label="Blood group" name="bloodGroup" defaultValue={member?.bloodGroup ?? ""} options={{ ...Object.fromEntries(BLOOD_GROUPS.map((group) => [group, group])), "": "Not set" }} />
      <TextArea label="Notes" hint="optional" name="notes" defaultValue={member?.notes ?? ""} placeholder="Injuries, goals, emergency contact" />
    </>
  )
}
