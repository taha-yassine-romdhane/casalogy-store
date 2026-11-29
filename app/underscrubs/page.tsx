import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Underscrubs | Casalogy',
  description: 'Breathable underscrubs to wear under your medical scrubs.',
}

export default function UnderscrubsPage() {
  return (
    <ProductListing
      endpoint="/api/products/category/underscrubs"
      eyebrow="Layer up"
      title="Underscrubs"
      description="Comfortable and breathable layers designed to be worn under your scrubs."
      listTitle="All underscrubs"
    />
  )
}
