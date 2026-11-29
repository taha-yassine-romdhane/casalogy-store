import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: "Women's medical wear | Casalogy",
  description: 'Scrubs and lab coats tailored for women in healthcare, made in Tunisia.',
}

export default function WomenPage() {
  return (
    <ProductListing
      endpoint="/api/products/filtered?gender=women"
      eyebrow="Tailored for women"
      title="Women's medical wear"
      description="Flattering, flexible scrubs and lab coats with the coverage and storage you need."
      listTitle="Women's collection"
      activeTab="/women"
    />
  )
}
