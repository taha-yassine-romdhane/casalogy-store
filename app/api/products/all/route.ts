import { NextResponse } from 'next/server'
import { getProductCards } from '@/lib/product-cards'

// GET /api/products/all - every active product, for the "Shop all" page
export async function GET() {
  try {
    const products = await getProductCards()
    return NextResponse.json({ products, total: products.length })
  } catch (error) {
    console.error('Error fetching products:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
