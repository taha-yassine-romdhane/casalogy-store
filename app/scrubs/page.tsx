import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Medical scrubs | Casalogy',
  description: 'Comfort-first medical scrubs designed and made in Tunisia.',
}

export default function ScrubsPage() {
  return (
    <ProductListing
      endpoint="/api/products/scrubs"
      eyebrow="Made to move"
      title="Scrubs"
      description="Everyday, sporty and hijebi scrubs developed with healthcare professionals in mind."
      listTitle="All scrubs"
      activeTab="/scrubs"
    />
  )
}
