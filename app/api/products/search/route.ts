import { NextRequest, NextResponse } from 'next/server'
import { getProductCards } from '@/lib/product-cards'

// GET /api/products/search?q=...
export async function GET(request: NextRequest) {
  try {
    const q = (new URL(request.url).searchParams.get('q') || '').trim()
    if (q.length < 2) {
      return NextResponse.json({ products: [], total: 0 })
    }

    const contains = { contains: q, mode: 'insensitive' as const }
    const products = await getProductCards(
      {
        OR: [
          { name: contains },
          { description: contains },
          { shortDescription: contains },
          { sku: contains },
          { fabricType: contains },
          { category: { name: contains } },
        ],
      },
      { orderBy: { isFeatured: 'desc' }, take: 60 },
    )
    return NextResponse.json({ products, total: products.length })
  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
