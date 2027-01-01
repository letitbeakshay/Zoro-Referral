import { requireStaffApi } from "@/lib/fit/auth"
import { photoResponse } from "@/lib/fit/photo"
import { prisma } from "@/lib/prisma"

/** The signed-in person's own picture. */
export async function GET() {
  const { staff, denied } = await requireStaffApi()
  if (denied) return denied
  const row = await prisma.gymStaff.findUnique({ where: { userId: staff.userId }, select: { avatar: true } })
  return photoResponse(row?.avatar)
}
