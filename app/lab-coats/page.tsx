import type { Metadata } from 'next'
import { ProductListing } from '@/components/shop/product-listing'

export const metadata: Metadata = {
  title: 'Lab coats | Casalogy',
  description: 'Professional lab coats for medical students and healthcare professionals in Tunisia.',
}

export default function LabCoatsPage() {
  return (
    <ProductListing
      endpoint="/api/products/category/lab-coats"
      eyebrow="Professional essentials"
      title="Lab coats"
      description="Clean lines, practical pockets, and comfortable fits for long clinical days."
      listTitle="All lab coats"
      activeTab="/lab-coats"
    />
  )
}
