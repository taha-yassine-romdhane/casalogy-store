import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Medical outerwear | Casalogy',
  description: 'Warm-up jackets and layers for healthcare professionals.',
}

export default function OuterwearPage() {
  return (
    <ProductListing
      endpoint="/api/products/category/outerwear"
      eyebrow="For cooler shifts"
      title="Medical outerwear"
      description="Warm-up jackets, fleece vests, and hoodies designed for healthcare professionals."
      listTitle="All outerwear"
    />
  )
}
