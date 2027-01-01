import { requireStaffApi } from "@/lib/fit/auth"
import { photoResponse } from "@/lib/fit/photo"
import { prisma } from "@/lib/prisma"

/** A member's photo, for signed-in staff of their gym. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaffApi()
  if (denied) return denied

  const { id } = await params
  const member = await prisma.member.findFirst({ where: { id, gymId: staff.gymId }, select: { avatar: true } })
  return photoResponse(member?.avatar)
}
