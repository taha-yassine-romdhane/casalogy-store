"use client"

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { ProductListing } from '@/components/shop/product-listing'

function SearchResults() {
  const q = (useSearchParams().get('q') || '').trim()

  return (
    <ProductListing
      key={q}
      endpoint={`/api/products/search?q=${encodeURIComponent(q)}`}
      eyebrow="Search"
      title={q ? `Results for \u201c${q}\u201d` : 'Search'}
      description={q ? undefined : 'Use the search icon at the top of the page to look for scrubs, lab coats or colours.'}
      listTitle="Matching products"
      emptyMessage={q.length >= 2 ? `Nothing matches \u201c${q}\u201d. Try a shorter or different word.` : 'Type at least two letters to search.'}
    />
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={null}>
      <SearchResults />
    </Suspense>
  )
}
