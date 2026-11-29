import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params

    // Find the category by slug
    const category = await prisma.category.findFirst({
      where: {
        slug: slug
      }
    })

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      )
    }

    // If this is a parent category, also include products from child categories
    const childCategories = await prisma.category.findMany({
      where: { parentId: category.id, isActive: true },
      select: { id: true },
    })
    const categoryIds = [category.id, ...childCategories.map(c => c.id)]

    // Fetch products in the category (primary categoryId OR many-to-many)
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { categoryId: { in: categoryIds } },
          { categories: { some: { categoryId: { in: categoryIds } } } }
        ]
      },
      include: {
        colors: {
          include: {
            color: true,
            images: {
              where: {
                isMain: true
              },
              take: 1
            }
          }
        },
        variants: {
          include: {
            size: true,
            color: true
          },
          where: {
            isActive: true
          }
        },
        reviews: {
          select: {
            rating: true
          }
        },
        category: {
          select: {
            name: true,
            slug: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Transform the data to match the frontend interface
    const transformedProducts = products.map(product => {
      // Calculate average rating
      const avgRating = product.reviews.length > 0
        ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / product.reviews.length
        : 0

      // Get unique colors with their codes
      const colors = product.colors.map(pc => ({
        name: pc.colorName,
        code: pc.colorCode
      }))
      const sizes = [...new Set(product.variants.map(v => v.size.name))]

      // Get main image URL
      const mainImage = product.colors.find(pc => pc.images.length > 0)?.images[0]?.url || null

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription,
        price: Number(product.price),
        comparePrice: product.comparePrice ? Number(product.comparePrice) : undefined,
        rating: Number(avgRating.toFixed(1)),
        reviews: product.reviews.length,
        colors,
        sizes,
        mainImage,
        isNew: false, // You can add logic to determine if product is new
        isOnSale: product.comparePrice && Number(product.comparePrice) > Number(product.price),
        isFeatured: product.isFeatured,
        totalStock: product.variants.reduce((sum, v) => sum + v.quantity, 0),
        dropAt: product.dropAt,
        isPreOrder: product.isPreOrder,
        fabricType: product.fabricType,
        pocketCount: product.pocketCount,
        gender: product.gender,
        category: product.category
      }
    })

    return NextResponse.json({
      category: {
        id: category.id,
        name: category.name,
        slug: category.slug,
        description: category.description,
        image: category.image
      },
      products: transformedProducts,
      total: transformedProducts.length
    })

  } catch (error) {
    console.error('Error fetching category products:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  } finally {
  }
}