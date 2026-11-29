import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: "Men's medical wear | Casalogy",
  description: 'Scrubs and lab coats cut for men in healthcare, made in Tunisia.',
}

export default function MenPage() {
  return (
    <ProductListing
      endpoint="/api/products/filtered?gender=men"
      eyebrow="Tailored for men"
      title="Men's medical wear"
      description="Clean lines, practical pockets, and comfortable fits built for long shifts."
      listTitle="Men's collection"
      activeTab="/men"
    />
  )
}
