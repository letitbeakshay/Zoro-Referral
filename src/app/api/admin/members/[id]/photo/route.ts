import { requireStaffApi } from "@/lib/fit/auth"
import { decodePhoto } from "@/lib/fit/photo"
import { prisma } from "@/lib/prisma"

/** A member's photo, for signed-in staff of their gym. Kept by the browser for a week. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { staff, denied } = await requireStaffApi()
  if (denied) return denied

  const { id } = await params
  const member = await prisma.member.findFirst({ where: { id, gymId: staff.gymId }, select: { avatar: true } })
  const photo = member?.avatar ? decodePhoto(member.avatar) : null
  if (!photo) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.type,
      "Cache-Control": "private, max-age=604800",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
