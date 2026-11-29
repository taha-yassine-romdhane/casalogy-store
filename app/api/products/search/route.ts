import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''

    if (!q || q.length < 2) {
      return NextResponse.json({ products: [], total: 0 })
    }

    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { shortDescription: { contains: q, mode: 'insensitive' } },
          { sku: { contains: q, mode: 'insensitive' } },
          { fabricType: { contains: q, mode: 'insensitive' } },
          { category: { name: { contains: q, mode: 'insensitive' } } },
        ],
      },
      include: {
        colors: {
          include: {
            color: true,
            images: { where: { isMain: true }, take: 1 },
          },
        },
        variants: {
          include: { size: true, color: true },
          where: { isActive: true },
        },
        reviews: { select: { rating: true } },
        category: { select: { name: true, slug: true } },
      },
      orderBy: { isFeatured: 'desc' },
      take: 60,
    })

    const transformed = products.map((p) => {
      const avgRating =
        p.reviews.length > 0
          ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length
          : 0
      const mainImage = p.colors.find((pc) => pc.images.length > 0)?.images[0]?.url ?? null

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        shortDescription: p.shortDescription,
        price: Number(p.price),
        comparePrice: p.comparePrice ? Number(p.comparePrice) : undefined,
        rating: Number(avgRating.toFixed(1)),
        reviews: p.reviews.length,
        colors: p.colors.map((pc) => ({ name: pc.colorName, code: pc.colorCode })),
        sizes: [...new Set(p.variants.map((v) => v.size.name))],
        mainImage,
        isOnSale: !!(p.comparePrice && Number(p.comparePrice) > Number(p.price)),
        isFeatured: p.isFeatured,
        totalStock: p.variants.reduce((sum, v) => sum + v.quantity, 0),
        dropAt: p.dropAt,
        isPreOrder: p.isPreOrder,
        gender: p.gender,
        category: p.category,
      }
    })

    return NextResponse.json({ products: transformed, total: transformed.length })
  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
