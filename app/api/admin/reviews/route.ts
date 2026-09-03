import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { verifyTokenEdge } from '@/lib/auth'

async function requireAdmin(request: NextRequest): Promise<NextResponse | null> {
  const token = request.cookies.get('auth-token')?.value
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const payload = await verifyTokenEdge(token)
  if (!payload || payload.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null
}

const reviewSelect = {
  id: true,
  rating: true,
  title: true,
  comment: true,
  isVerified: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, firstName: true, lastName: true, email: true } },
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      images: { orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { url: true, altText: true } },
    },
  },
} satisfies Prisma.ReviewSelect

// GET /api/admin/reviews - paginated list with filters + stats
// Query: page, limit, search (product name / customer name / email), rating (1-5), verified ('true' | 'false')
export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20))
    const search = (searchParams.get('search') || '').trim()
    const ratingParam = searchParams.get('rating')
    const verifiedParam = searchParams.get('verified')

    const where: Prisma.ReviewWhereInput = {}

    if (search) {
      where.OR = [
        { product: { name: { contains: search, mode: 'insensitive' } } },
        { user: { firstName: { contains: search, mode: 'insensitive' } } },
        { user: { lastName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { title: { contains: search, mode: 'insensitive' } },
        { comment: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (ratingParam) {
      const rating = parseInt(ratingParam, 10)
      if (rating >= 1 && rating <= 5) where.rating = rating
    }

    if (verifiedParam === 'true' || verifiedParam === 'false') {
      where.isVerified = verifiedParam === 'true'
    }

    const [reviews, total, aggregate, verifiedCount] = await Promise.all([
      prisma.review.findMany({
        where,
        select: reviewSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.review.count({ where }),
      prisma.review.aggregate({ _count: { _all: true }, _avg: { rating: true } }),
      prisma.review.count({ where: { isVerified: true } }),
    ])

    return NextResponse.json({
      reviews,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      stats: {
        total: aggregate._count._all,
        averageRating: aggregate._avg.rating ?? 0,
        verified: verifiedCount,
      },
    })
  } catch (error) {
    console.error('Error fetching reviews:', error)
    return NextResponse.json({ error: 'Failed to fetch reviews' }, { status: 500 })
  }
}

// PATCH /api/admin/reviews - update a review by id (body: { id, isVerified })
export async function PATCH(request: NextRequest) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const body = await request.json()
    const id = typeof body?.id === 'string' ? body.id : null
    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 })
    }
    if (typeof body.isVerified !== 'boolean') {
      return NextResponse.json({ error: 'isVerified (boolean) is required' }, { status: 400 })
    }

    const review = await prisma.review.update({
      where: { id },
      data: { isVerified: body.isVerified },
      select: reviewSelect,
    })

    return NextResponse.json(review)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }
    console.error('Error updating review:', error)
    return NextResponse.json({ error: 'Failed to update review' }, { status: 500 })
  }
}
