"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireStaff, type Staff } from "@/lib/fit/auth"
import { nextReferralCode, syncMemberExpiry } from "@/lib/fit/data"
import { formatDate, isYmd, toDate, todayIn } from "@/lib/fit/dates"
import { normalizePhone } from "@/lib/fit/phone"
import { issueInvoice } from "@/lib/fit/invoices"
import { endOtherSessions } from "@/lib/fit/session"
import { ACTIVITY_KINDS, BLOOD_GROUPS, LEAD_SOURCES, PAYMENT_METHODS } from "@/lib/fit/options"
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
const method = z.string().refine((v) => PAYMENT_METHODS.includes(v), "Choose how they paid").optional()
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
    method,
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

/** Adds a line the app writes itself to a lead's or member's activity. */
function logEvent(tx: Prisma.TransactionClient, staff: Staff, who: { leadId: string } | { memberId: string }, body: string) {
  return tx.activity.create({ data: { ...who, gymId: staff.gymId, kind: "event", body, createdBy: staff.email } })
}

/** Saves a membership together with the payment taken for it and its invoice. */
async function sellMembership(
  tx: Prisma.TransactionClient,
  staff: Staff,
  memberId: string,
  { due, method, ...data }: { planName: string; startsOn: Date; endsOn: Date; amount: Prisma.Decimal | null; due: Prisma.Decimal; method?: string }
) {
  const today = toDate(todayIn(staff.gym.timezone))
  const paid = data.amount ?? new Prisma.Decimal(0)
  const membership = await tx.membership.create({ data: { ...data, gymId: staff.gymId, memberId } })
  if (paid.gt(0)) {
    await tx.payment.create({
      data: { gymId: staff.gymId, memberId, membershipId: membership.id, kind: "membership", amount: paid, method, paidOn: today },
    })
  }
  if (paid.plus(due).gt(0)) {
    await issueInvoice(tx, membership.id, { paid, due, method: paid.gt(0) ? method ?? null : null, issuedOn: today })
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
  const count = await prisma.$transaction(async (tx) => {
    const { count } = await tx.lead.updateMany({ where: { id, gymId: staff.gymId }, data: { followUpOn: toDate(date) } })
    if (count) await logEvent(tx, staff, { leadId: id }, `Follow-up set for ${formatDate(date)}`)
    return count
  })
  if (!count) return { error: "This lead no longer exists" }
  revalidatePath("/admin", "layout")
}

export async function setLeadStatus(id: string, status: "open" | "lost"): Promise<ActionResult> {
  const staff = await requireStaff()
  if (status !== "open" && status !== "lost") return { error: "Unknown status" }
  const count = await prisma.$transaction(async (tx) => {
    const { count } = await tx.lead.updateMany({ where: { id, gymId: staff.gymId, status: { not: "converted" } }, data: { status } })
    if (count) await logEvent(tx, staff, { leadId: id }, status === "lost" ? "Marked as not interested" : "Reopened")
    return count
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

  let memberId: string
  try {
    memberId = await prisma.$transaction(async (tx) => {
      const member = await tx.member.create({
        data: {
          ...data,
          balanceDue: plan?.data?.due,
          joinedOn: data.joinedOn ?? plan?.data?.startsOn ?? toDate(todayIn(staff.gym.timezone)),
          gymId: staff.gymId,
          referralCode: await nextReferralCode(tx),
        },
      })
      if (plan?.data) {
        await sellMembership(tx, staff, member.id, plan.data)
        await syncMemberExpiry(tx, member.id)
      }
      if (leadId) {
        const { count } = await tx.lead.updateMany({
          where: { id: leadId, gymId: staff.gymId },
          data: { status: "converted", convertedMemberId: member.id },
        })
        if (count) await logEvent(tx, staff, { leadId }, "Joined as a member")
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

/** Replaces a member's photo, straight from the camera on their page. */
export async function setMemberPhoto(id: string, photo: string): Promise<ActionResult> {
  const staff = await requireStaff()
  if (!isSmallPhoto(photo)) return { error: "That photo could not be used. Try another one." }
  const { count } = await prisma.member.updateMany({ where: { id, gymId: staff.gymId }, data: { avatar: photo } })
  if (!count) return { error: "This member no longer exists" }
  revalidatePath("/admin", "layout")
}

export async function addMembership(memberId: string, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(membershipSchema, form)
  if (failure) return failure

  const found = await prisma.$transaction(async (tx) => {
    const member = await tx.member.findFirst({ where: { id: memberId, gymId: staff.gymId } })
    if (!member) return false
    await sellMembership(tx, staff, memberId, data)
    await tx.member.update({ where: { id: memberId }, data: { balanceDue: { increment: data.due } } })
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
  const { data, failure } = parse(z.object({ paid: money, method }), form)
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
      data: { gymId: staff.gymId, memberId, kind: "balance", amount: paid, method: data.method, paidOn: toDate(todayIn(staff.gym.timezone)) },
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

export async function deleteMembership(id: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.$transaction(async (tx) => {
    const membership = await tx.membership.findFirst({
      where: { id, gymId: staff.gymId },
      include: { member: { select: { name: true } } },
    })
    if (!membership) return
    // Keeps the number used, so no two invoices ever share one.
    await tx.invoice.updateMany({ where: { membershipId: id }, data: { cancelledAt: new Date() } })
    await tx.membership.delete({ where: { id } })
    await syncMemberExpiry(tx, membership.memberId)
    await audit(tx, staff, "MEMBERSHIP_DELETE", `${membership.planName} removed from ${membership.member.name}`)
  })
  revalidatePath("/admin", "layout")
}

/** Makes the invoice for a membership sold before invoices existed. */
export async function createInvoice(membershipId: string): Promise<ActionResult> {
  const staff = await requireStaff()
  try {
    const error = await prisma.$transaction(async (tx) => {
      const membership = await tx.membership.findFirst({
        where: { id: membershipId, gymId: staff.gymId },
        include: { payments: true, invoice: true, member: { include: { invoices: { where: { cancelledAt: null } }, memberships: { orderBy: [{ endsOn: "desc" }, { createdAt: "desc" }], take: 1 } } } },
      })
      if (!membership) return "This membership no longer exists"
      if (membership.invoice) return null
      const zero = new Prisma.Decimal(0)
      const paid = membership.payments.length
        ? membership.payments.reduce((sum, payment) => sum.plus(payment.amount), zero)
        : membership.amount ?? zero
      // What they owe belongs to their latest plan, less anything already billed.
      const { balanceDue, invoices, memberships } = membership.member
      const billed = invoices.reduce((sum, invoice) => sum.plus(invoice.due), zero)
      const due = memberships[0]?.id === membershipId ? Prisma.Decimal.max(balanceDue.minus(billed), zero) : zero
      if (paid.plus(due).lte(0)) return "No amount was recorded for this membership"
      const method = membership.payments.find((payment) => payment.method)?.method ?? null
      await issueInvoice(tx, membershipId, { paid, due, method, issuedOn: toDate(todayIn(staff.gym.timezone)) })
      return null
    })
    if (error) return { error }
  } catch (error) {
    // A double tap: the first one made it.
    if (!isDuplicate(error)) throw error
  }
  revalidatePath("/admin", "layout")
}

// Activity -----------------------------------------------------------------

const activitySchema = z.object({
  kind: z.string().refine((v) => v in ACTIVITY_KINDS, "Choose what this was"),
  body: z.string().trim().min(1, "Write what was said").max(2000, "Keep this under 2000 characters"),
})

export async function addActivity(who: { leadId: string } | { memberId: string }, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(activitySchema, form)
  if (failure) return failure
  const { gymId } = staff
  const found = "leadId" in who
    ? await prisma.lead.count({ where: { id: who.leadId, gymId } })
    : await prisma.member.count({ where: { id: who.memberId, gymId } })
  if (!found) return { error: "This person was removed" }
  const target = "leadId" in who ? { leadId: who.leadId } : { memberId: who.memberId }
  await prisma.activity.create({ data: { ...target, ...data, gymId, createdBy: staff.email } })
  revalidatePath("/admin", "layout")
}

export async function deleteActivity(id: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.activity.deleteMany({ where: { id, gymId: staff.gymId, kind: { not: "event" } } })
  revalidatePath("/admin", "layout")
}

// Profile ------------------------------------------------------------------

const planSchema = z.object({
  name: z.string().trim().min(2, "Enter the plan's name").max(60, "Keep this under 60 characters"),
  days: z.string().trim().refine((v) => /^\d{1,4}$/.test(v) && Number(v) >= 1 && Number(v) <= 3650, "Enter how many days it lasts").transform(Number),
  amount: money,
})

/** Adds a plan, or changes one when an id is given. Past sales keep the name and price they were made with. */
export async function savePlan(id: string | null, form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(planSchema, form)
  if (failure) return failure
  const { gymId } = staff
  const taken = { error: `You already have a plan called ${data.name}`, field: "name" }
  const others = await prisma.plan.findMany({ where: { gymId, ...(id ? { id: { not: id } } : {}) }, select: { name: true } })
  if (others.some((plan) => plan.name.toLowerCase() === data.name.toLowerCase())) return taken
  try {
    const saved = await prisma.$transaction(async (tx) => {
      if (id) {
        const { count } = await tx.plan.updateMany({ where: { id, gymId }, data })
        if (!count) return false
      } else {
        await tx.plan.create({ data: { ...data, gymId } })
      }
      await audit(tx, staff, id ? "PLAN_EDIT" : "PLAN_ADD", `Plan ${data.name}: ${data.days} days, ${data.amount ? `₹${data.amount}` : "no price"}`)
      return true
    })
    if (!saved) return { error: "This plan no longer exists" }
  } catch (error) {
    if (isDuplicate(error)) return taken
    throw error
  }
  revalidatePath("/admin", "layout")
  redirect("/admin/profile/plans")
}

export async function deletePlan(id: string): Promise<ActionResult> {
  const staff = await requireStaff()
  await prisma.$transaction(async (tx) => {
    const plan = await tx.plan.findFirst({ where: { id, gymId: staff.gymId } })
    if (!plan) return
    await tx.plan.deleteMany({ where: { id } })
    await audit(tx, staff, "PLAN_DELETE", `Plan ${plan.name} removed`)
  })
  revalidatePath("/admin", "layout")
  redirect("/admin/profile/plans")
}

const profileSchema = z.object({
  name: z.string().trim().max(60, "Keep this under 60 characters").transform((v) => v || null),
  avatar: memberSchema.shape.avatar,
})

export async function updateProfile(form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(profileSchema, form)
  if (failure) return failure
  await prisma.gymStaff.update({ where: { userId: staff.userId }, data })
  revalidatePath("/admin", "layout")
  redirect("/admin/profile")
}

/** Replaces the signed-in person's picture, straight from the camera on Profile. */
export async function setMyPhoto(photo: string): Promise<ActionResult> {
  const staff = await requireStaff()
  if (!isSmallPhoto(photo)) return { error: "That photo could not be used. Try another one." }
  await prisma.gymStaff.update({ where: { userId: staff.userId }, data: { avatar: photo } })
  revalidatePath("/admin", "layout")
}

const gymSchema = z.object({
  name: z.string().trim().min(2, "Enter your gym's name").max(80, "That name is too long"),
  invoiceName: optionalText(80),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^[+\d][\d\s()-]{5,19}$/.test(v) && v.replace(/\D/g, "").length >= 6), "Enter a phone number")
    .transform((v) => v || null),
  address: optionalText(200),
})

export async function updateGym(form: FormData): Promise<ActionResult> {
  const staff = await requireStaff()
  const { data, failure } = parse(gymSchema, form)
  if (failure) return failure
  await prisma.$transaction(async (tx) => {
    await tx.gym.update({ where: { id: staff.gymId }, data })
    await audit(tx, staff, "GYM_EDIT", `Gym details saved: ${[data.name, data.invoiceName, data.phone, data.address].filter(Boolean).join(", ")}`)
  })
  revalidatePath("/admin", "layout")
  redirect("/admin/profile")
}

/** After a password change, so a phone that was lost or shared can't stay signed in. */
export async function signOutOtherPhones(): Promise<void> {
  const staff = await requireStaff()
  await endOtherSessions(staff.userId)
}
