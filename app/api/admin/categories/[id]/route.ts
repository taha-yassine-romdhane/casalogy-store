import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyTokenEdge } from '@/lib/auth'

async function requireAdmin(request: NextRequest) {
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

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

// PUT /api/admin/categories/[id] - Update category
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(request)
    if (denied) return denied

    const { id } = await params
    const body = await request.json()
    const { name, slug, description, image, isActive, sortOrder } = body

    const existingCategory = await prisma.category.findUnique({ where: { id } })
    if (!existingCategory) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 })
    }

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const trimmedName = name.trim()
    const finalSlug = typeof slug === 'string' && slug.trim() ? slugify(slug) : slugify(trimmedName)
    if (!finalSlug) {
      return NextResponse.json({ error: 'Slug must contain letters or numbers' }, { status: 400 })
    }

    const duplicate = await prisma.category.findFirst({
      where: {
        id: { not: id },
        OR: [{ name: trimmedName }, { slug: finalSlug }],
      },
    })
    if (duplicate) {
      return NextResponse.json(
        {
          error:
            duplicate.slug === finalSlug
              ? 'A category with this slug already exists'
              : 'A category with this name already exists',
        },
        { status: 400 },
      )
    }

    const category = await prisma.category.update({
      where: { id },
      include: { _count: { select: { products: true } } },
      data: {
        name: trimmedName,
        slug: finalSlug,
        description: typeof description === 'string' && description.trim() ? description.trim() : null,
        image: typeof image === 'string' && image.trim() ? image.trim() : null,
        isActive: typeof isActive === 'boolean' ? isActive : existingCategory.isActive,
        sortOrder: Number.isInteger(sortOrder) ? sortOrder : existingCategory.sortOrder,
      },
    })

    const { _count, ...rest } = category
    return NextResponse.json({
      ...rest,
      productCount: _count.products,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    })
  } catch (error) {
    console.error('Error updating category:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/admin/categories/[id] - Delete category
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(request)
    if (denied) return denied

    const { id } = await params

    // Check if category exists
    const existingCategory = await prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true, children: true },
        },
      },
    })

    if (!existingCategory) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 })
    }

    // Check if category has products
    if (existingCategory._count.products > 0) {
      return NextResponse.json(
        { error: `Cannot delete category that contains ${existingCategory._count.products} product(s)` },
        { status: 400 },
      )
    }

    // Check if category has sub-categories (FK would otherwise fail)
    if (existingCategory._count.children > 0) {
      return NextResponse.json(
        { error: `Cannot delete category that has ${existingCategory._count.children} sub-categor${existingCategory._count.children === 1 ? 'y' : 'ies'}` },
        { status: 400 },
      )
    }

    await prisma.category.delete({ where: { id } })

    return NextResponse.json({ message: 'Category deleted successfully' })
  } catch (error) {
    console.error('Error deleting category:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
