import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Medical accessories | Casalogy',
  description: 'Accessories that complete your professional look.',
}

export default function AccessoriesPage() {
  return (
    <ProductListing
      endpoint="/api/products/category/accessories"
      eyebrow="The finishing touches"
      title="Accessories"
      description="Socks, caps, badges and other essentials to complete your professional look."
      listTitle="All accessories"
    />
  )
}
