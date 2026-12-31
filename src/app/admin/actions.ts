"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireStaff, type Staff } from "@/lib/fit/auth"
import { nextReferralCode, syncMemberExpiry } from "@/lib/fit/data"
import { isYmd, toDate, todayIn } from "@/lib/fit/dates"
import { normalizePhone } from "@/lib/fit/phone"
import { BLOOD_GROUPS, LEAD_SOURCES } from "@/lib/fit/options"
import { isSmallPhoto } from "@/lib/fit/photo"

export type ActionResult = { error: string; field?: string } | void

const optionalText = (max: number) =>
  z.string().trim().max(max, `Keep this under ${max} characters`).transform((v) => v || null)
const optionalDate = z
  .string()
  .refine((v) => v === "" || isYmd(v), "Enter a valid date")
  .transform((v) => (v ? toDate(v) : null))
const requiredDate = z.string().refine(isYmd, "Enter a valid date").transform(toDate)
const phone = z.string().transform((v, ctx) => {
  const normalized = normalizePhone(v)
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "Enter a 10-digit mobile number, or start with + and the country code",
    })
    return z.NEVER
  }
  return normalized
})
const money = z
  .string()
  .trim()
  .refine((v) => /^(\d{1,8}(\.\d{1,2})?)?$/.test(v), "Enter the amount as a number")
  .transform((v) => (v ? new Prisma.Decimal(v) : null))
const name = z.string().trim().min(2, "Enter the person's name").max(80, "That name is too long")

const leadSchema = z.object({
  name,
  phone,
  source: z.string().trim().min(1, "Choose a source").max(40),
  interest: z.enum(["high", "medium", "low"]),
  followUpOn: optionalDate,
  notes: optionalText(1000),
})

const memberSchema = z.object({
  name,
  phone,
  email: z.union([z.literal(""), z.email("Enter a valid email")]).transform((v) => v || null),
  membershipId: optionalText(40),
  gender: z.enum(["", "male", "female", "other"]).transform((v) => v || null),
  dateOfBirth: optionalDate,
  joinedOn: optionalDate,
  bloodGroup: z
    .string()
    .refine((v) => v === "" || BLOOD_GROUPS.includes(v), "Choose a blood group")
    .transform((v) => v || null),
  notes: optionalText(1000),
  // Only sent when the photo was changed on the form; empty means it was removed.
  avatar: z
    .string()
    .refine((v) => v === "" || isSmallPhoto(v), "That photo could not be used. Try another one.")
    .transform((v) => v || null)
    .optional(),
})
const memberEditSchema = memberSchema.extend({
  balanceDue: money.transform((v) => v ?? new Prisma.Decimal(0)),
})

const membershipSchema = z
  .object({
    planName: z.string().trim().min(1, "Enter the plan name").max(60),
    startsOn: requiredDate,
    endsOn: requiredDate,
    amount: money,
    due: money.transform((v) => v ?? new Prisma.Decimal(0)),
  })
  .refine((v) => v.endsOn >= v.startsOn, {
    message: "The end date is before the start date",
    path: ["endsOn"],
  })

function parse<T extends z.ZodType>(schema: T, form: FormData) {
  const result = schema.safeParse(Object.fromEntries(form))
  if (result.success) return { data: result.data as z.output<T>, failure: null }
  const issue = result.error.issues[0]
  return { data: null, failure: { error: issue.message, field: String(issue.path[0] ?? "") } }
}

function isDuplicate(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
}

const PHONE_TAKEN = { error: "Another member already has this phone number", field: "phone" }

function audit(tx: Prisma.TransactionClient, staff: Staff, action: string, details: string) {
  return tx.auditLog.create({
    data: { gymId: staff.gymId, action, details, performedBy: staff.email },
  })
}

/** Saves a membership together with the payment taken for it. */
async function sellMembership(
  tx: Prisma.TransactionClient,
  staff: Staff,
  memberId: string,
  data: { planName: string; startsOn: Date; endsOn: Date; amount: Prisma.Decimal | null }
) {
  const membership = await tx.membership.create({ data: { ...data, gymId: staff.gymId, memberId } })
  if (data.amount?.gt(0)) {
    await tx.payment.create({
      data: { gymId: staff.gymId, memberId, membershipId: membership.id, kind: "membership", amount: data.amount, paidOn: toDate(todayIn(staff.gym.timezone)) },
    })
  }
}

// Leads --------------------------------------------------------------------

export async function createLead(form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(leadSchema, form)
  if (failure) return failure
  if (!LEAD_SOURCES.includes(data.source)) return { error: "Choose a source", field: "source" }

  const [openLead, member] = await Promise.all([
    prisma.lead.findFirst({
      where: { gymId: staff.gymId, phone: data.phone, status: "open" },
      select: { name: true },
    }),
    prisma.member.findUnique({
      where: { gymId_phone: { gymId: staff.gymId, phone: data.phone } },
      select: { name: true },
    }),
  ])
  if (openLead) return { error: `${openLead.name} is already an open lead with this number`, field: "phone" }
  if (member) return { error: `${member.name} is already a member with this number`, field: "phone" }

  const lead = await prisma.lead.create({ data: { ...data, gymId: staff.gymId } })
  revalidatePath("/admin", "layout")
  redirect(`/admin/leads/${lead.id}`)
}

export async function updateLead(id: string, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(leadSchema, form)
  if (failure) return failure

  const { count } = await prisma.lead.updateMany({ where: { id, gymId: staff.gymId }, data })
  if (!count) return { error: "This lead no longer exists" }
  revalidatePath("/admin", "layout")
  redirect(`/admin/leads/${id}`)
}

export async function setFollowUp(id: string, date: string): Promise<ActionResult> {
  const staff = await requireStaff()
  if (!isYmd(date)) return { error: "Enter a valid date" }
  const { count } = await prisma.lead.updateMany({
    where: { id, gymId: staff.gymId },
    data: { followUpOn: toDate(date) },
  })
  if (!count) return { error: "This lead no longer exists" }
  revalidatePath("/admin", "layout")
}

export async function setLeadStatus(id: string, status: "open" | "lost"): Promise<ActionResult> {
  const staff = await requireStaff()
  if (status !== "open" && status !== "lost") return { error: "Unknown status" }
  const { count } = await prisma.lead.updateMany({
    where: { id, gymId: staff.gymId, status: { not: "converted" } },
    data: { status },
  })
  if (!count) return { error: "This lead can't be changed any more" }
  revalidatePath("/admin", "layout")
}

export async function deleteLead(id: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({ where: { id, gymId: staff.gymId } })
    if (!lead) return
    await tx.lead.delete({ where: { id } })
    await audit(tx, staff, "LEAD_DELETE", `Lead ${lead.name} (${lead.phone}) deleted`)
  })
  revalidatePath("/admin", "layout")
  redirect("/admin/leads")
}

// Members ------------------------------------------------------------------

export async function createMember(leadId: string | null, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(memberSchema, form)
  if (failure) return failure

  const withPlan = form.get("withPlan") === "on"
  const plan = withPlan ? parse(membershipSchema, form) : null
  if (plan?.failure) return plan.failure
  const { due, ...membership } = plan?.data ?? { due: undefined }

  let memberId: string
  try {
    memberId = await prisma.$transaction(async (tx) => {
      const member = await tx.member.create({
        data: {
          ...data,
          balanceDue: due,
          joinedOn: data.joinedOn ?? plan?.data?.startsOn ?? toDate(todayIn(staff.gym.timezone)),
          gymId: staff.gymId,
          referralCode: await nextReferralCode(tx),
        },
      })
      if ("planName" in membership) {
        await sellMembership(tx, staff, member.id, membership)
        await syncMemberExpiry(tx, member.id)
      }
      if (leadId) {
        await tx.lead.updateMany({
          where: { id: leadId, gymId: staff.gymId },
          data: { status: "converted", convertedMemberId: member.id },
        })
      }
      await audit(tx, staff, "MEMBER_CREATE", `Member ${member.name} (${member.referralCode}) added`)
      return member.id
    })
  } catch (error) {
    if (isDuplicate(error)) return PHONE_TAKEN
    throw error
  }
  revalidatePath("/admin", "layout")
  redirect(`/admin/members/${memberId}`)
}

export async function updateMember(id: string, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(memberEditSchema, form)
  if (failure) return failure
  try {
    const found = await prisma.$transaction(async (tx) => {
      const before = await tx.member.findFirst({ where: { id, gymId: staff.gymId }, select: { balanceDue: true } })
      if (!before) return false
      await tx.member.update({ where: { id }, data })
      if (!before.balanceDue.equals(data.balanceDue)) {
        await audit(tx, staff, "BALANCE_EDIT", `Balance for ${data.name} changed from ₹${before.balanceDue} to ₹${data.balanceDue}`)
      }
      return true
    })
    if (!found) return { error: "This member no longer exists" }
  } catch (error) {
    if (isDuplicate(error)) return PHONE_TAKEN
    throw error
  }
  revalidatePath("/admin", "layout")
  redirect(`/admin/members/${id}`)
}

export async function addMembership(memberId: string, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(membershipSchema, form)
  if (failure) return failure

  const found = await prisma.$transaction(async (tx) => {
    const member = await tx.member.findFirst({ where: { id: memberId, gymId: staff.gymId } })
    if (!member) return false
    const { due, ...membership } = data
    await sellMembership(tx, staff, memberId, membership)
    await tx.member.update({ where: { id: memberId }, data: { balanceDue: { increment: due } } })
    await syncMemberExpiry(tx, memberId)
    await audit(tx, staff, "MEMBERSHIP_ADD", `${data.planName} added for ${member.name}`)
    return true
  })
  if (!found) return { error: "This member no longer exists" }
  revalidatePath("/admin", "layout")
  redirect(`/admin/members/${memberId}`)
}

export async function recordPayment(memberId: string, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(z.object({ paid: money }), form)
  if (failure) return failure
  const paid = data.paid
  if (!paid?.gt(0)) return { error: "Enter the amount they paid", field: "paid" }

  const saved = await prisma.$transaction(async (tx) => {
    // The balance check is part of the update, so a double tap can't take it below zero.
    const { count } = await tx.member.updateMany({
      where: { id: memberId, gymId: staff.gymId, balanceDue: { gte: paid } },
      data: { balanceDue: { decrement: paid } },
    })
    if (!count) return false
    const member = await tx.member.findUniqueOrThrow({ where: { id: memberId }, select: { name: true, balanceDue: true } })
    await tx.payment.create({
      data: { gymId: staff.gymId, memberId, kind: "balance", amount: paid, paidOn: toDate(todayIn(staff.gym.timezone)) },
    })
    await audit(tx, staff, "PAYMENT", `₹${paid} received from ${member.name}, ₹${member.balanceDue} left`)
    return true
  })
  if (!saved) return { error: "That is more than they owe", field: "paid" }
  revalidatePath("/admin", "layout")
}

/** Undoes a balance payment entered by mistake, putting the amount back on the member's balance. */
export async function deletePayment(id: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id, gymId: staff.gymId, kind: "balance" },
      include: { member: { select: { name: true } } },
    })
    if (!payment) return
    // Counting the rows removed stops a double tap adding the amount back twice.
    const { count } = await tx.payment.deleteMany({ where: { id } })
    if (!count) return
    await tx.member.update({ where: { id: payment.memberId }, data: { balanceDue: { increment: payment.amount } } })
    await audit(tx, staff, "PAYMENT_DELETE", `₹${payment.amount} payment from ${payment.member.name} removed`)
  })
  revalidatePath("/admin", "layout")
}

/** Notes that a member was messaged today, which rests them on the Home list. */
export async function logContact(memberId: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.member.updateMany({
    where: { id: memberId, gymId: staff.gymId },
    data: { lastContactedOn: toDate(todayIn(staff.gym.timezone)) },
  })
  revalidatePath("/admin", "layout")
}

export async function deleteMembership(id: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.$transaction(async (tx) => {
    const membership = await tx.membership.findFirst({
      where: { id, gymId: staff.gymId },
      include: { member: { select: { name: true } } },
    })
    if (!membership) return
    await tx.membership.delete({ where: { id } })
    await syncMemberExpiry(tx, membership.memberId)
    await audit(tx, staff, "MEMBERSHIP_DELETE", `${membership.planName} removed from ${membership.member.name}`)
  })
  revalidatePath("/admin", "layout")
}
