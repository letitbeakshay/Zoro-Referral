// src/app/api/admin/members/[id]/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireStaffApi } from '@/lib/fit/auth'
import { normalizePhone } from '@/lib/fit/phone'

interface RouteParams {
  params: Promise<{ id: string }>
}

// PUT: Edit Member Details
export async function PUT(request: Request, { params }: RouteParams) {
  try {
    const { staff, denied } = await requireStaffApi()
    if (denied) return denied

    const { id } = await params
    const body = await request.json()
    const { name, email, membershipId } = body
    const phone = normalizePhone(String(body.phone ?? ''))

    if (!name || !phone) {
      return NextResponse.json({ error: 'Name and a valid phone number are required' }, { status: 400 })
    }

    // Check if phone is already taken by another member
    const conflictingMember = await prisma.member.findFirst({
      where: {
        gymId: staff.gymId,
        phone,
        NOT: { id },
      },
    })

    if (conflictingMember) {
      return NextResponse.json({ error: 'A member with this phone number already exists' }, { status: 409 })
    }

    const updatedMember = await prisma.member.update({
      where: { id, gymId: staff.gymId },
      data: {
        name,
        phone,
        email: email || null,
        membershipId: membershipId || null,
      },
    })

    // Log the audit
    await prisma.auditLog.create({
      data: {
        action: 'MEMBER_UPDATE',
        details: `Member details for ${name} (${updatedMember.referralCode}) updated`,
        performedBy: staff.email,
        gymId: staff.gymId,
      },
    })

    return NextResponse.json({ member: updatedMember }, { status: 200 })
  } catch (error: any) {
    console.error('Error updating member:', error)
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
  }
}

// PATCH: Toggle Member Active/Inactive status
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { staff, denied } = await requireStaffApi()
    if (denied) return denied

    const { id } = await params
    const body = await request.json()
    const { membershipStatus } = body

    if (!membershipStatus || !['active', 'inactive'].includes(membershipStatus)) {
      return NextResponse.json({ error: 'Valid status (active/inactive) is required' }, { status: 400 })
    }

    const updatedMember = await prisma.member.update({
      where: { id, gymId: staff.gymId },
      data: {
        membershipStatus,
      },
    })

    // Log the audit
    await prisma.auditLog.create({
      data: {
        action: 'MEMBER_STATUS_TOGGLE',
        details: `Member status of ${updatedMember.name} (${updatedMember.referralCode}) set to ${membershipStatus}`,
        performedBy: staff.email,
        gymId: staff.gymId,
      },
    })

    return NextResponse.json({ member: updatedMember }, { status: 200 })
  } catch (error: any) {
    console.error('Error toggling member status:', error)
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
  }
}
