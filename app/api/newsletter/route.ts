import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// POST /api/newsletter - join the newsletter list
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const email = String(body.email || '').trim().toLowerCase()
    const source = body.source ? String(body.source).slice(0, 40) : null

    if (!EMAIL.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 })
    }

    // Signing up twice is not an error for the visitor
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: {},
      create: { email, source },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Newsletter signup error:', error)
    return NextResponse.json({ error: 'Could not save your email. Please try again.' }, { status: 500 })
  }
}
