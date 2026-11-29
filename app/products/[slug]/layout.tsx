import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'

const SITE_URL = process.env.NEXTAUTH_URL || 'https://casalogystore.com'

/** Plain text for search results: the description field holds light markdown. */
function plainText(value: string | null | undefined, max = 160): string | undefined {
  if (!value) return undefined
  const text = value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[*_#>`•]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return undefined
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

async function getProduct(slug: string) {
  return prisma.product.findFirst({
    where: { slug, isActive: true },
    select: {
      name: true,
      slug: true,
      sku: true,
      price: true,
      description: true,
      shortDescription: true,
      metaTitle: true,
      metaDescription: true,
      images: { orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { url: true } },
      variants: { where: { isActive: true }, select: { quantity: true } },
      reviews: { select: { rating: true } },
    },
  })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const product = await getProduct(slug).catch(() => null)
  if (!product) return { title: 'Product not found | Casalogy' }

  const title = product.metaTitle || `${product.name.trim()} | Casalogy`
  const description =
    product.metaDescription ||
    plainText(product.shortDescription) ||
    plainText(product.description) ||
    `${product.name.trim()} by Casalogy: medical wear designed and made in Tunisia.`
  const image = product.images[0]?.url
  const url = `${SITE_URL}/products/${product.slug}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: 'Casalogy',
      type: 'website',
      images: image ? [{ url: image.startsWith('http') ? image : `${SITE_URL}${image}` }] : undefined,
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description },
  }
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const product = await getProduct(slug).catch(() => null)

  // Structured data so search engines can show price, stock and rating
  const jsonLd = product && {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name.trim(),
    sku: product.sku,
    description: plainText(product.shortDescription || product.description, 300),
    image: product.images[0]?.url
      ? [product.images[0].url.startsWith('http') ? product.images[0].url : `${SITE_URL}${product.images[0].url}`]
      : undefined,
    brand: { '@type': 'Brand', name: 'Casalogy' },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/products/${product.slug}`,
      priceCurrency: 'TND',
      price: Number(product.price).toFixed(2),
      availability: product.variants.some((v) => v.quantity > 0)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
    ...(product.reviews.length > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: (product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length).toFixed(1),
        reviewCount: product.reviews.length,
      },
    }),
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      {children}
    </>
  )
}
