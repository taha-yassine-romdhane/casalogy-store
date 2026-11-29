import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// GET /api/admin/newsletter - subscriber list (admin session enforced by middleware)
export async function GET() {
  try {
    const subscribers = await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: 'desc' } })
    return NextResponse.json({ subscribers, total: subscribers.length })
  } catch (error) {
    console.error('Error fetching newsletter subscribers:', error)
    return NextResponse.json({ error: 'Failed to fetch subscribers' }, { status: 500 })
  }
}
