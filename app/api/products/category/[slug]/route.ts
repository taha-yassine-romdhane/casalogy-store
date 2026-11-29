import { NextRequest, NextResponse } from 'next/server'
import { categoryScope, getProductCards } from '@/lib/product-cards'

// GET /api/products/category/[slug] - products of a category and its sub-categories
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params
    const scope = await categoryScope(slug)
    if (!scope) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 })
    }

    const products = await getProductCards(scope.where)
    const { category } = scope
    return NextResponse.json({
      category: {
        id: category.id,
        name: category.name,
        slug: category.slug,
        description: category.description,
        image: category.image,
      },
      products,
      total: products.length,
    })
  } catch (error) {
    console.error('Error fetching category products:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
