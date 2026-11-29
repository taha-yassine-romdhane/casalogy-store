import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'New arrivals | Casalogy',
  description: 'The latest scrubs, lab coats and colours from Casalogy.',
}

export default function NewArrivalsPage() {
  return (
    <ProductListing
      endpoint="/api/products/filtered?newArrivals=true"
      eyebrow="Just landed"
      title="New arrivals"
      description="The latest styles and colours, fresh from our Tunisian workshop."
      listTitle="Newest products"
      activeTab="/new-arrivals"
      emptyMessage="No new arrivals right now. New pieces are on the way."
    />
  )
}
