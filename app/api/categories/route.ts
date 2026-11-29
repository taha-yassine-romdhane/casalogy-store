import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        sortOrder: true,
      },
      orderBy: { sortOrder: 'asc' },
    })

    // Build tree: top-level nodes with their children
    const parents = categories.filter(c => !c.parentId)
    const tree = parents.map(parent => ({
      ...parent,
      children: categories
        .filter(c => c.parentId === parent.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }))

    return NextResponse.json({ categories, tree })
  } catch (error) {
    console.error('Error fetching categories:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
