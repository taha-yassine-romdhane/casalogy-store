import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyTokenEdge } from '@/lib/auth'


// GET /api/admin/categories - List all categories
export async function GET(request: NextRequest) {
  try {
    // Verify admin authentication
    const token = request.cookies.get('auth-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await verifyTokenEdge(token)
    if (!payload || payload.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const categories = await prisma.category.findMany({
      include: {
        _count: {
          select: {
            products: true
          }
        }
      },
      orderBy: { sortOrder: 'asc' }
    })

    // Transform data to match frontend expectations
    const transformedCategories = categories.map(category => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      image: category.image,
      parentId: category.parentId,
      isActive: category.isActive,
      sortOrder: category.sortOrder,
      productCount: category._count.products,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString()
    }))

    return NextResponse.json(transformedCategories)
  } catch (error) {
    console.error('Error fetching categories:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/admin/categories - Create new category
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await verifyTokenEdge(token)
    if (!payload || payload.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { name, slug: requestedSlug, description, image, isActive, sortOrder } = body

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      )
    }

    // Generate slug from the requested slug (if any) or the name
    const slugify = (value: string) => value.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const slug = typeof requestedSlug === 'string' && requestedSlug.trim() ? slugify(requestedSlug) : slugify(name)
    if (!slug) {
      return NextResponse.json({ error: 'Slug must contain letters or numbers' }, { status: 400 })
    }

    // Check if category with same name or slug exists
    const existingCategory = await prisma.category.findFirst({
      where: { 
        OR: [
          { name: name.trim() },
          { slug }
        ]
      }
    })
    if (existingCategory) {
      return NextResponse.json(
        { error: existingCategory.name === name.trim() ? 'A category with this name already exists' : 'A category with this slug already exists' },
        { status: 400 }
      )
    }

    // Get the next sort order if not provided
    const maxSortOrder = await prisma.category.aggregate({
      _max: { sortOrder: true }
    })

    const category = await prisma.category.create({
      data: {
        name: name.trim(),
        slug,
        description: typeof description === 'string' && description.trim() ? description.trim() : null,
        image: typeof image === 'string' && image.trim() ? image.trim() : null,
        sortOrder: Number.isInteger(sortOrder) ? sortOrder : (maxSortOrder._max.sortOrder || 0) + 1,
        isActive: typeof isActive === 'boolean' ? isActive : true
      }
    })

    return NextResponse.json({
      ...category,
      productCount: 0,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString()
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating category:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}