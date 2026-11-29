import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Medical footwear | Casalogy',
  description: 'Supportive footwear for healthcare professionals.',
}

export default function FootwearPage() {
  return (
    <ProductListing
      endpoint="/api/products/category/footwear"
      eyebrow="On your feet all day"
      title="Medical footwear"
      description="Comfortable and supportive footwear with non-slip soles and easy-clean materials."
      listTitle="All footwear"
    />
  )
}
