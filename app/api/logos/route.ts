import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const logos = await prisma.logo.findMany({
      where: { isActive: true },
      select: { id: true, name: true, url: true },
      orderBy: { sortOrder: 'asc' },
    })
    return NextResponse.json({ logos })
  } catch (error) {
    console.error('Error fetching logos:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
