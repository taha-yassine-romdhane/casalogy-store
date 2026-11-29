import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { getProductCards } from '@/lib/product-cards'

// GET /api/products/filtered?gender=women|men&newArrivals=true
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const gender = searchParams.get('gender')
    const where: Prisma.ProductWhereInput = {}

    if (gender && gender !== 'all') {
      where.gender = { equals: gender, mode: 'insensitive' }
    }

    // New arrivals: products added in the last 5 months
    if (searchParams.get('newArrivals') === 'true') {
      const since = new Date()
      since.setMonth(since.getMonth() - 5)
      where.createdAt = { gte: since }
    }

    const products = await getProductCards(where)
    return NextResponse.json({ products, total: products.length })
  } catch (error) {
    console.error('Error fetching filtered products:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
