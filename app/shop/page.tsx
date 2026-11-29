import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Shop medical wear | Casalogy',
  description: 'Professional scrubs and lab coats designed and made in Tunisia.',
}

export default function ShopPage() {
  return (
    <ProductListing
      endpoint="/api/products/all"
      title="Shop medical wear"
      description="Professional scrubs and lab coats designed for comfort, movement, and long clinical days."
      listTitle="All products"
      activeTab="/shop"
    />
  )
}
