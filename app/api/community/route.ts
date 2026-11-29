import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const sections = await prisma.communitySection.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    })
    return NextResponse.json({ sections })
  } catch (error) {
    console.error('Error fetching community sections:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
