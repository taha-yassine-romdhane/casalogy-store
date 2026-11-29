import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * One shape for every product card on the storefront (home, lists, search,
 * suggestions), built in one place so the pages cannot drift apart.
 */

export type ProductBadge = 'BEST SELLER' | 'NEW' | 'POPULAR'

export interface ProductCardData {
  id: string
  name: string
  slug: string
  description: string | null
  shortDescription: string | null
  price: number
  comparePrice?: number
  rating: number
  reviews: number
  colors: { name: string; code: string }[]
  sizes: string[]
  mainImage: string | null
  isNew: boolean
  isOnSale: boolean
  isFeatured: boolean
  badge: ProductBadge | null
  /** e.g. "Women · Ocean Blue" */
  label: string
  /** Which "Designed for" filter the product belongs to */
  audience: 'women' | 'men' | 'hijebi' | 'unisex'
  totalStock: number
  dropAt: Date | null
  isPreOrder: boolean
  fabricType: string | null
  pocketCount: number | null
  gender: string | null
  category: { name: string; slug: string }
  createdAt: Date
}

/** Products created in the last 45 days carry the NEW badge. */
const NEW_DAYS = 45

const cardInclude = {
  colors: {
    orderBy: { sortOrder: 'asc' },
    include: { images: { where: { isMain: true }, take: 1 } },
  },
  variants: { where: { isActive: true }, include: { size: true } },
  reviews: { select: { rating: true } },
  category: { select: { name: true, slug: true } },
} satisfies Prisma.ProductInclude

/** Ids of the products that sold the most pieces (cancelled and returned orders excluded). */
async function bestSellerIds(limit = 2): Promise<Set<string>> {
  const rows = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: { order: { status: { notIn: ['CANCELLED', 'RETURNED'] } } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: limit,
  })
  return new Set(rows.filter((r) => (r._sum.quantity ?? 0) > 0).map((r) => r.productId))
}

function audienceOf(gender: string | null, categorySlug: string, name: string): ProductCardData['audience'] {
  if (categorySlug.includes('hijebi') || /hijebi|hijabi/i.test(name)) return 'hijebi'
  const g = (gender || '').toLowerCase()
  if (g === 'women') return 'women'
  if (g === 'men') return 'men'
  return 'unisex'
}

const AUDIENCE_LABEL: Record<ProductCardData['audience'], string> = {
  women: 'Women',
  men: 'Men',
  hijebi: 'Hijebi',
  unisex: 'Unisex',
}

export async function getProductCards(
  where: Prisma.ProductWhereInput = {},
  options: { orderBy?: Prisma.ProductOrderByWithRelationInput; take?: number } = {},
): Promise<ProductCardData[]> {
  const [products, bestSellers] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, ...where },
      include: cardInclude,
      orderBy: options.orderBy ?? { createdAt: 'desc' },
      take: options.take,
    }),
    bestSellerIds(),
  ])

  const newSince = Date.now() - NEW_DAYS * 24 * 60 * 60 * 1000

  return products.map((product) => {
    const rating =
      product.reviews.length > 0 ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length : 0
    const isNew = product.createdAt.getTime() >= newSince
    const audience = audienceOf(product.gender, product.category.slug, product.name)
    const firstColor = product.colors[0]

    const badge: ProductBadge | null = bestSellers.has(product.id)
      ? 'BEST SELLER'
      : isNew
        ? 'NEW'
        : product.isFeatured
          ? 'POPULAR'
          : null

    return {
      id: product.id,
      name: product.name.trim(),
      slug: product.slug,
      description: product.description,
      shortDescription: product.shortDescription,
      price: Number(product.price),
      comparePrice: product.comparePrice ? Number(product.comparePrice) : undefined,
      rating: Number(rating.toFixed(1)),
      reviews: product.reviews.length,
      colors: product.colors.map((c) => ({ name: c.colorName, code: c.colorCode })),
      sizes: [...new Set(product.variants.map((v) => v.size.name))],
      mainImage: product.colors.find((c) => c.images.length > 0)?.images[0]?.url ?? null,
      isNew,
      isOnSale: !!product.comparePrice && Number(product.comparePrice) > Number(product.price),
      isFeatured: product.isFeatured,
      badge,
      label: [AUDIENCE_LABEL[audience], firstColor?.colorName].filter(Boolean).join(' · '),
      audience,
      totalStock: product.variants.reduce((sum, v) => sum + v.quantity, 0),
      dropAt: product.dropAt,
      isPreOrder: product.isPreOrder,
      fabricType: product.fabricType,
      pocketCount: product.pocketCount,
      gender: product.gender,
      category: product.category,
      createdAt: product.createdAt,
    }
  })
}

/** Ids of a category and its direct children, for "products in this category" queries. */
export async function categoryScope(slug: string) {
  const category = await prisma.category.findFirst({ where: { slug } })
  if (!category) return null
  const children = await prisma.category.findMany({
    where: { parentId: category.id, isActive: true },
    select: { id: true },
  })
  const ids = [category.id, ...children.map((c) => c.id)]
  const where: Prisma.ProductWhereInput = {
    OR: [{ categoryId: { in: ids } }, { categories: { some: { categoryId: { in: ids } } } }],
  }
  return { category, where }
}
