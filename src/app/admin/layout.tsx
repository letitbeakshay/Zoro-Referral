import type { Metadata } from "next"
import { Shell } from "@/components/fit/Shell"
import { requireStaff } from "@/lib/fit/auth"
import { prisma } from "@/lib/prisma"

export const metadata: Metadata = {
  title: { template: "%s | Zoro Fit", default: "Zoro Fit" },
  description: "Leads, members and renewals for your gym.",
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff()
  const newReferrals = await prisma.referral.count({
    where: { status: "lead", referrer: { gymId: staff.gymId } },
  })
  return (
    <Shell gymName={staff.gym.name} email={staff.email} newReferrals={newReferrals}>
      {children}
    </Shell>
  )
}
