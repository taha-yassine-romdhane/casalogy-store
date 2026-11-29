import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'

const SITE_URL = process.env.NEXTAUTH_URL || 'https://casalogystore.com'

// Built on request so new products appear without a redeploy
export const dynamic = 'force-dynamic'

const STATIC_PATHS = [
  '',
  '/shop',
  '/women',
  '/men',
  '/scrubs',
  '/hijebi-scrubs',
  '/lab-coats',
  '/new-arrivals',
  '/underscrubs',
  '/accessories',
  '/size-guide',
  '/community',
  '/about',
  '/contact',
  '/faq',
  '/shipping',
  '/returns',
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    prisma.category.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
  ]).catch(() => [[], []] as const)

  return [
    ...STATIC_PATHS.map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: 'weekly' as const,
      priority: path === '' ? 1 : 0.6,
    })),
    ...categories.map((category) => ({
      url: `${SITE_URL}/category/${category.slug}`,
      lastModified: category.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...products.map((product) => ({
      url: `${SITE_URL}/products/${product.slug}`,
      lastModified: product.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
