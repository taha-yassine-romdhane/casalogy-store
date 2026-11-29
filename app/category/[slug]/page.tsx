import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { ProductListing } from '@/components/shop/product-listing'

async function getCategory(slug: string) {
  return prisma.category.findFirst({
    where: { slug, isActive: true },
    select: { name: true, slug: true, description: true },
  })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const category = await getCategory(slug).catch(() => null)
  if (!category) return { title: 'Category not found | Casalogy' }
  return {
    title: `${category.name} | Casalogy`,
    description: category.description || `${category.name} by Casalogy: medical wear designed and made in Tunisia.`,
  }
}

export default async function CategoryRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const category = await getCategory(slug)
  if (!category) notFound()

  return (
    <ProductListing
      endpoint={`/api/products/category/${category.slug}`}
      title={category.name}
      description={category.description || 'Medical wear designed for comfort, movement, and long clinical days.'}
      listTitle={`All ${category.name.toLowerCase()}`}
      activeTab={`/${category.slug}`}
    />
  )
}
