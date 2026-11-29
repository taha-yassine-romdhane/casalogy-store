import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// DELETE /api/admin/newsletter/[id] - remove a subscriber (admin session enforced by middleware)
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const existing = await prisma.newsletterSubscriber.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Subscriber not found' }, { status: 404 })
    }
    await prisma.newsletterSubscriber.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting newsletter subscriber:', error)
    return NextResponse.json({ error: 'Failed to remove subscriber' }, { status: 500 })
  }
}
