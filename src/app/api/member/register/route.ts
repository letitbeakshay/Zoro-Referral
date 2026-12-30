// src/app/api/member/register/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { PUBLIC_GYM_ID } from '@/lib/fit/auth'
import { nextReferralCode } from '@/lib/fit/data'
import { isSmallPhoto } from '@/lib/fit/photo'
import { normalizePhone } from '@/lib/fit/phone'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { name, phone, email, membershipId, avatar } = body

    // 1. Basic validation
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }
    if (!phone?.trim()) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 })
    }

    if (avatar && !isSmallPhoto(avatar)) {
      return NextResponse.json({ error: 'That photo could not be used. Please try another one.' }, { status: 400 })
    }

    const gymId = PUBLIC_GYM_ID
    const cleanPhone = normalizePhone(phone)
    if (!cleanPhone) {
      return NextResponse.json({ error: 'Enter a valid 10-digit phone number' }, { status: 400 })
    }
    const cleanName = name.trim()

    // 2. Check if phone number is already registered
    const existingMember = await prisma.member.findUnique({
      where: { gymId_phone: { gymId, phone: cleanPhone } },
    })

    if (existingMember) {
      return NextResponse.json({
        error: 'A member with this phone number is already registered. Please use Member Lookup to retrieve your referral code.'
      }, { status: 409 })
    }

    // 4. Save member to database
    const newMember = await prisma.$transaction(async (tx) => tx.member.create({
      data: {
        gymId,
        name: cleanName,
        phone: cleanPhone,
        email: email?.trim() || null,
        membershipId: membershipId?.trim() || null,
        referralCode: await nextReferralCode(tx),
        membershipStatus: 'active',
        avatar: avatar || null, // Base64 profile photo data URL
      },
    }))
    const { referralCode } = newMember

    // 5. Log the audit event
    await prisma.auditLog.create({
      data: {
        gymId,
        action: 'MEMBER_REGISTER',
        details: `Member ${cleanName} (${referralCode}) self-registered with phone ${cleanPhone}`,
        performedBy: cleanName,
      },
    })

    // 6. Create a notification for the admin panel
    await prisma.notification.create({
      data: {
        gymId,
        type: 'new_member',
        title: 'New Member Self-Registered',
        message: `${cleanName} registered directly. Referral code ${referralCode} generated.`,
      },
    })

    return NextResponse.json({ member: { name: newMember.name, referralCode } }, { status: 201 })
  } catch (error: any) {
    console.error('Error in member self-registration:', error)
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 })
  }
}
