// src/app/api/admin/members/route.ts
import { createHash } from 'crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireStaffApi } from '@/lib/fit/auth'

// GET: List all members (for admin directory)
export async function GET() {
  try {
    const { staff, denied } = await requireStaffApi()
    if (denied) return denied

    const members = await prisma.member.findMany({
      where: { gymId: staff.gymId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { referrals: true }
        }
      }
    })

    // Send links to the photos, not the photos, to keep this response small.
    const rows = members.map((member) => ({
      ...member,
      avatar: member.avatar && `/api/admin/members/${member.id}/photo?v=${createHash("md5").update(member.avatar).digest("hex").slice(0, 8)}`,
    }))
    return NextResponse.json({ members: rows }, { status: 200 })
  } catch (error: any) {
    console.error('Error fetching members:', error)
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
  }
}
