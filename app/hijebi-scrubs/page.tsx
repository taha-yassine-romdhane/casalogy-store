import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Hijebi scrubs | Casalogy',
  description: 'Modest, performance-led hijebi scrubs designed and made in Tunisia.',
}

export default function HijebiScrubsPage() {
  return (
    <ProductListing
      endpoint="/api/products/category/hijebi-scrubs"
      eyebrow="Modest by design"
      title="Hijebi scrubs"
      description="Longer cuts and soft stretch fabrics that give comfortable coverage through every shift."
      listTitle="Hijebi collection"
      activeTab="/hijebi-scrubs"
    />
  )
}
