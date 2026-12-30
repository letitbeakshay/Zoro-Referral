// src/app/api/member/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { PUBLIC_GYM_ID, requireStaffApi } from '@/lib/fit/auth'
import { nextReferralCode } from '@/lib/fit/data'
import { isSmallPhoto } from '@/lib/fit/photo'
import { normalizePhone } from '@/lib/fit/phone'
import { memberFormSchema } from '@/lib/validators'

// GET: Lookup member by phone number. There is no lookup by referral code: codes run
// in sequence, so anyone could use one to list the gym's members.
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const phone = searchParams.get('phone')

    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 })
    }

    // Public endpoint: return only what the referral pages show, never contact
    // details, photos, notes or membership dates.
    const select = { name: true, referralCode: true, membershipStatus: true }
    const member = await prisma.member.findUnique({
      where: { gymId_phone: { gymId: PUBLIC_GYM_ID, phone: normalizePhone(phone) ?? phone.trim() } },
      select,
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    if (member.membershipStatus !== 'active') {
      return NextResponse.json({ error: 'Membership is inactive. Please contact the reception.' }, { status: 403 })
    }

    return NextResponse.json({ member }, { status: 200 })
  } catch (error: any) {
    console.error('Error looking up member:', error)
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
  }
}

// POST: Create a new member (Admin action)
export async function POST(request: Request) {
  try {
    const { staff, denied } = await requireStaffApi()
    if (denied) return denied

    const { gymId } = staff
    const body = await request.json()
    
    // Validate request body
    const validation = memberFormSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 })
    }

    const { name, email, membershipId, avatar } = validation.data
    if (avatar && !isSmallPhoto(avatar)) {
      return NextResponse.json({ error: 'That photo is too large' }, { status: 400 })
    }
    const phone = normalizePhone(validation.data.phone)
    if (!phone) {
      return NextResponse.json({ error: 'Enter a valid phone number' }, { status: 400 })
    }

    // Check if phone number already exists
    const existingMember = await prisma.member.findUnique({
      where: { gymId_phone: { gymId, phone } },
    })

    if (existingMember) {
      return NextResponse.json({ error: 'A member with this phone number already exists' }, { status: 409 })
    }

    // Save member to database
    const newMember = await prisma.$transaction(async (tx) => tx.member.create({
      data: {
        gymId,
        name,
        phone,
        email: email || null,
        membershipId: membershipId || null,
        referralCode: await nextReferralCode(tx),
        membershipStatus: 'active',
        avatar: avatar || null,
      },
    }))
    const { referralCode } = newMember

    // Log the audit event
    await prisma.auditLog.create({
      data: {
        gymId,
        action: 'MEMBER_CREATE',
        details: `Member ${name} (${referralCode}) created with phone ${phone}`,
        performedBy: staff.email,
      },
    })

    // Create a notification
    await prisma.notification.create({
      data: {
        gymId,
        type: 'new_member',
        title: 'New Member Joined',
        message: `${name} has been added. Referral code ${referralCode} generated.`,
      },
    })

    return NextResponse.json({ member: newMember }, { status: 201 })
  } catch (error: any) {
    console.error('Error creating member:', error)
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
  }
}
