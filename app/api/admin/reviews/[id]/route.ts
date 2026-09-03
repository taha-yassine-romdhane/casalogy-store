import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { verifyTokenEdge } from '@/lib/auth'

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

// GET /api/admin/reviews/[id]
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await params
    const review = await prisma.review.findUnique({ where: { id }, select: reviewSelect })
    if (!review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }
    return NextResponse.json(review)
  } catch (error) {
    console.error('Error fetching review:', error)
    return NextResponse.json({ error: 'Failed to fetch review' }, { status: 500 })
  }
}

// PATCH /api/admin/reviews/[id] - body: { isVerified: boolean }
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await params
    const body = await request.json()
    if (typeof body?.isVerified !== 'boolean') {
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

// DELETE /api/admin/reviews/[id]
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request)
  if (denied) return denied

  try {
    const { id } = await params
    await prisma.review.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }
    console.error('Error deleting review:', error)
    return NextResponse.json({ error: 'Failed to delete review' }, { status: 500 })
  }
}
