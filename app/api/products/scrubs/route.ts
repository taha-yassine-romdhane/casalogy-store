import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getProductCards } from '@/lib/product-cards'

// GET /api/products/scrubs - products across every scrubs category
export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      where: { slug: { contains: 'scrubs' }, isActive: true },
      select: { id: true },
    })
    const ids = categories.map((c) => c.id)

    const products = await getProductCards({
      OR: [{ categoryId: { in: ids } }, { categories: { some: { categoryId: { in: ids } } } }],
    })
    return NextResponse.json({ products, total: products.length })
  } catch (error) {
    console.error('Error fetching scrubs products:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
