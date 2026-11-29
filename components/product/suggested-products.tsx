"use client"

import { useState, useEffect, useRef, useCallback } from 'react'
import { ChevronLeft, ChevronRight, ShoppingCart, Eye, Package } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { QuickAddModal } from '@/components/product/quick-add-modal'
import { AvailabilityBadge } from '@/components/product/availability-badge'

interface SuggestedProduct {
  id: string
  name: string
  slug: string
  price: number
  comparePrice?: number
  colors: Array<{ name: string; code: string }>
  sizes: string[]
  mainImage: string | null
  totalStock?: number
  dropAt?: string | null
  isPreOrder?: boolean
}

interface ModalTarget {
  slug: string
  name: string
  image: string | null
}

interface Props {
  categorySlug: string
  currentProductId: string
}

// ─── Product card ─────────────────────────────────────────────────────────────

function ProductCard({
  product,
  onOpenModal,
}: {
  product: SuggestedProduct
  onOpenModal: () => void
}) {
  return (
    <div className="flex-none w-52 sm:w-60 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden group/card">
      <Link href={`/products/${product.slug}`}>
        <div className="aspect-[3/4] bg-gray-50 relative overflow-hidden">
          {product.mainImage ? (
            <Image
              src={product.mainImage}
              alt={product.name}
              fill
              className="object-cover group-hover/card:scale-105 transition-transform duration-500"
              sizes="(max-width: 640px) 208px, 240px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="w-12 h-12 text-gray-300" />
            </div>
          )}
          {product.comparePrice && product.comparePrice > product.price && (
            <span className="absolute top-2 left-2 px-2 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full uppercase tracking-wide">
              Sale
            </span>
          )}
          <AvailabilityBadge product={product} className="absolute top-2 right-2" />
        </div>
      </Link>

      <div className="p-3">
        <Link href={`/products/${product.slug}`}>
          <h4 className="font-semibold text-[#282828] text-sm line-clamp-2 hover:underline leading-snug mb-1.5">
            {product.name}
          </h4>
        </Link>

        <div className="flex items-baseline gap-2 mb-2">
          <span className="font-bold text-[#282828] text-sm">{product.price.toFixed(2)} TND</span>
          {product.comparePrice && product.comparePrice > product.price && (
            <span className="text-xs text-gray-400 line-through">{product.comparePrice.toFixed(2)} TND</span>
          )}
        </div>

        {product.colors.length > 0 && (
          <div className="flex items-center gap-1 mb-3">
            {product.colors.slice(0, 6).map((c) => (
              <div
                key={c.name}
                className="w-3.5 h-3.5 rounded-full border border-gray-300 flex-shrink-0"
                style={{ backgroundColor: c.code }}
                title={c.name}
              />
            ))}
            {product.colors.length > 6 && (
              <span className="text-[10px] text-gray-500 ml-0.5">+{product.colors.length - 6}</span>
            )}
          </div>
        )}

        <div className="flex gap-1.5">
          <Link
            href={`/products/${product.slug}`}
            className="flex-1 py-2 text-[11px] font-semibold border border-gray-200 rounded-xl text-[#282828] text-center hover:bg-gray-50 transition-colors flex items-center justify-center gap-1"
          >
            <Eye className="w-3 h-3" />
            Details
          </Link>
          <button
            onClick={onOpenModal}
            className="flex-1 py-2 text-[11px] font-semibold rounded-xl bg-[#282828] text-white hover:bg-gray-700 transition-colors flex items-center justify-center gap-1"
          >
            <ShoppingCart className="w-3 h-3" />
            Add
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function SuggestedProducts({ categorySlug, currentProductId }: Props) {
  const [products, setProducts] = useState<SuggestedProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [modalTarget, setModalTarget] = useState<ModalTarget | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!categorySlug) return
    fetch(`/api/products/category/${categorySlug}`)
      .then((r) => r.json())
      .then((d) => {
        const all: SuggestedProduct[] = d.products ?? []
        setProducts(all.filter((p) => p.id !== currentProductId).slice(0, 12))
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [categorySlug, currentProductId])

  const scroll = useCallback((dir: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: dir === 'left' ? -320 : 320, behavior: 'smooth' })
  }, [])

  if (loading) {
    return (
      <div className="mt-20 border-t pt-16">
        <div className="h-8 bg-gray-200 rounded w-56 mb-8 animate-pulse" />
        <div className="flex gap-4 overflow-hidden">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex-none w-60 animate-pulse">
              <div className="aspect-[3/4] bg-gray-200 rounded-2xl mb-3" />
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (products.length === 0) return null

  return (
    <>
      <div className="mt-20 border-t pt-16">
        <h2 className="text-2xl font-bold text-[#282828] mb-8">You May Also Like</h2>

        <div className="relative group/carousel">
          <button
            onClick={() => scroll('left')}
            aria-label="Scroll left"
            className="absolute -left-5 top-1/2 -translate-y-8 z-10 w-10 h-10 bg-white shadow-lg border border-gray-200 rounded-full flex items-center justify-center hover:bg-gray-50 transition-all opacity-0 group-hover/carousel:opacity-100 focus:opacity-100"
          >
            <ChevronLeft className="w-5 h-5 text-gray-700" />
          </button>

          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenModal={() =>
                  setModalTarget({
                    slug: product.slug,
                    name: product.name,
                    image: product.mainImage,
                  })
                }
              />
            ))}
          </div>

          <button
            onClick={() => scroll('right')}
            aria-label="Scroll right"
            className="absolute -right-5 top-1/2 -translate-y-8 z-10 w-10 h-10 bg-white shadow-lg border border-gray-200 rounded-full flex items-center justify-center hover:bg-gray-50 transition-all opacity-0 group-hover/carousel:opacity-100 focus:opacity-100"
          >
            <ChevronRight className="w-5 h-5 text-gray-700" />
          </button>
        </div>
      </div>

      {/* Quick-add modal */}
      {modalTarget && (
        <QuickAddModal
          productSlug={modalTarget.slug}
          productName={modalTarget.name}
          productImage={modalTarget.image}
          onClose={() => setModalTarget(null)}
        />
      )}
    </>
  )
}
