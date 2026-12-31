import { Shell } from "@/components/fit/Shell"
import { appMetadata, appViewport } from "@/lib/fit/app-metadata"
import { requireStaff } from "@/lib/fit/auth"
import { prisma } from "@/lib/prisma"

export const metadata = appMetadata
export const viewport = appViewport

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
