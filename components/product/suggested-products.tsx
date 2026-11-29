"use client"

import { useEffect, useState } from 'react'
import { CardProduct, ProductCard } from '@/components/product/product-card'

interface Props {
  categorySlug: string
  currentProductId: string
}

/** Other products from the same category, shown under a product page. */
export function SuggestedProducts({ categorySlug, currentProductId }: Props) {
  const [products, setProducts] = useState<CardProduct[]>([])

  useEffect(() => {
    if (!categorySlug) return
    let cancelled = false
    fetch(`/api/products/category/${categorySlug}`)
      .then((response) => (response.ok ? response.json() : { products: [] }))
      .then((data) => {
        if (cancelled) return
        const all: CardProduct[] = data.products ?? []
        setProducts(all.filter((product) => product.id !== currentProductId).slice(0, 8))
      })
      .catch(() => {
        // Suggestions are optional: the page works without them
      })
    return () => {
      cancelled = true
    }
  }, [categorySlug, currentProductId])

  if (products.length === 0) return null

  return (
    <section className="mt-16 border-t border-[#dfe1dc] pt-12" aria-labelledby="suggested-title">
      <p className="text-xs uppercase tracking-[0.16em] text-moss">Complete the look</p>
      <h2 id="suggested-title" className="mt-3 text-3xl font-normal leading-10 tracking-[-0.04em] text-ink lg:text-4xl">
        You may also like
      </h2>
      <div className="scrollbar-hide -mx-4 mt-8 flex snap-x gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
        {products.slice(0, 4).map((product) => (
          <ProductCard key={product.id} product={product} variant="shop" className="w-[245px] flex-shrink-0 snap-start lg:w-auto" />
        ))}
      </div>
    </section>
  )
}
