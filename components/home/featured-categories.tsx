"use client"

import { useState, useEffect, useRef, useCallback } from 'react'
import { ChevronLeft, ChevronRight, ShoppingCart, Eye, Package } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { QuickAddModal } from '@/components/product/quick-add-modal'

interface CategoryProduct {
  id: string
  name: string
  slug: string
  price: number
  comparePrice?: number
  colors: Array<{ name: string; code: string }>
  sizes: string[]
  mainImage: string | null
}

interface Category {
  id: string
  name: string
  slug: string
  description?: string
  image?: string
}

interface FeaturedCategory {
  id: string
  categoryId: string
  title?: string
  description?: string
  imageUrl?: string
  isActive: boolean
  sortOrder: number
  category: Category
}

interface ModalTarget {
  slug: string
  name: string
  image: string | null
}

// ─── Product card ─────────────────────────────────────────────────────────────

function ProductCard({
  product,
  onOpenModal,
}: {
  product: CategoryProduct
  onOpenModal: () => void
}) {
  return (
    <div className="flex-none w-52 sm:w-60 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden group/card">
      {/* Image */}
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
        </div>
      </Link>

      <div className="p-3">
        <Link href={`/products/${product.slug}`}>
          <h4 className="font-semibold text-[#282828] text-sm line-clamp-2 hover:underline leading-snug mb-1.5">
            {product.name}
          </h4>
        </Link>

        {/* Star rating */}
        <div className="flex items-center gap-1 mb-1.5">
          {[1, 2, 3, 4, 5].map((star) => (
            <svg key={star} className={`w-3 h-3 ${star <= 4 ? 'text-amber-400' : 'text-gray-200'}`} fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
          ))}
          <span className="text-[10px] text-gray-400 ml-0.5">4.8</span>
        </div>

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

// ─── Main section ─────────────────────────────────────────────────────────────

export function FeaturedCategories() {
  const [categories, setCategories] = useState<FeaturedCategory[]>([])
  const [categoryProducts, setCategoryProducts] = useState<Record<string, CategoryProduct[]>>({})
  const [loading, setLoading] = useState(true)
  const [modalTarget, setModalTarget] = useState<ModalTarget | null>(null)
  const carouselRefs = useRef<Record<string, HTMLDivElement | null>>({})

  useEffect(() => {
    fetchAll()
  }, [])

  const fetchAll = async () => {
    try {
      const res = await fetch('/api/featured-categories')
      if (!res.ok) return
      const data: FeaturedCategory[] = await res.json()
      setCategories(data)

      const results = await Promise.all(
        data.map(async (cat) => {
          try {
            const r = await fetch(`/api/products/category/${cat.category.slug}`)
            if (!r.ok) return { slug: cat.category.slug, products: [] as CategoryProduct[] }
            const d = await r.json()
            return { slug: cat.category.slug, products: (d.products ?? []) as CategoryProduct[] }
          } catch {
            return { slug: cat.category.slug, products: [] as CategoryProduct[] }
          }
        })
      )

      const map: Record<string, CategoryProduct[]> = {}
      results.forEach(({ slug, products }) => { map[slug] = products })
      setCategoryProducts(map)
    } catch (error) {
      console.error('Error fetching featured categories:', error)
    } finally {
      setLoading(false)
    }
  }

  const scroll = useCallback((slug: string, dir: 'left' | 'right') => {
    const el = carouselRefs.current[slug]
    if (!el) return
    el.scrollBy({ left: dir === 'left' ? -320 : 320, behavior: 'smooth' })
  }, [])

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="text-center mb-16">
            <div className="h-5 bg-gray-200 rounded-full w-40 mx-auto mb-4 animate-pulse" />
            <div className="h-12 bg-gray-200 rounded w-72 mx-auto mb-4 animate-pulse" />
            <div className="h-5 bg-gray-200 rounded w-96 mx-auto animate-pulse" />
          </div>
          {[1, 2].map((i) => (
            <div key={i} className="mb-16">
              <div className="h-32 bg-gray-200 rounded-2xl mb-6 animate-pulse" />
              <div className="flex gap-4 overflow-hidden">
                {[1, 2, 3, 4].map((j) => (
                  <div key={j} className="flex-none w-60 animate-pulse">
                    <div className="aspect-[3/4] bg-gray-200 rounded-2xl mb-3" />
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                    <div className="h-4 bg-gray-200 rounded w-1/2" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    )
  }

  if (categories.length === 0) return null

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <>
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          {/* Section header */}
          <div className="text-center mb-10 sm:mb-16">
            <div className="inline-block px-4 py-1.5 bg-gradient-to-r from-blue-100 to-indigo-100 rounded-full mb-3 sm:mb-4">
              <span className="text-xs sm:text-sm font-semibold text-indigo-700 tracking-wide uppercase">Premium Collection</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#282828] mb-3 sm:mb-4 leading-tight">
              Shop by Category
            </h2>
            <p className="text-base sm:text-lg text-gray-500 max-w-2xl mx-auto leading-relaxed px-4">
              Premium medical apparel designed for comfort, functionality, and style.
            </p>
          </div>

          {/* One block per category */}
          {categories.map((cat) => {
            const slug = cat.category.slug
            const products = categoryProducts[slug] ?? []
            const catName = cat.title || cat.category.name
            const catImg = cat.imageUrl || cat.category.image

            return (
              <div key={cat.id} className="mb-20 last:mb-0">
                {/* Category banner */}
                <div className="relative rounded-2xl overflow-hidden mb-6 h-28 sm:h-32">
                  {catImg ? (
                    <>
                      <Image
                        src={catImg}
                        alt={catName}
                        fill
                        className="object-cover"
                        sizes="(max-width: 1280px) 100vw, 1280px"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-transparent" />
                    </>
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-r from-[#282828] via-gray-700 to-gray-600" />
                  )}
                  <div className="absolute inset-0 flex items-center px-8">
                    <div>
                      <h3 className="text-2xl sm:text-3xl font-bold text-white uppercase tracking-widest drop-shadow">
                        {catName}
                      </h3>
                      {(cat.description || cat.category.description) && (
                        <p className="text-white/70 text-sm mt-1 line-clamp-1 max-w-md">
                          {cat.description || cat.category.description}
                        </p>
                      )}
                      {products.length > 0 && (
                        <p className="text-white/50 text-xs mt-0.5">
                          {products.length} product{products.length !== 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Products carousel */}
                {products.length === 0 ? (
                  <div className="text-center py-12 text-gray-400 text-sm">
                    No products available in this category yet.
                  </div>
                ) : (
                  <div className="relative group/carousel">
                    <button
                      onClick={() => scroll(slug, 'left')}
                      aria-label="Scroll left"
                      className="absolute -left-5 top-1/2 -translate-y-8 z-10 w-10 h-10 bg-white shadow-lg border border-gray-200 rounded-full flex items-center justify-center hover:bg-gray-50 transition-all opacity-0 group-hover/carousel:opacity-100 focus:opacity-100"
                    >
                      <ChevronLeft className="w-5 h-5 text-gray-700" />
                    </button>

                    <div
                      ref={(el) => { carouselRefs.current[slug] = el }}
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
                      onClick={() => scroll(slug, 'right')}
                      aria-label="Scroll right"
                      className="absolute -right-5 top-1/2 -translate-y-8 z-10 w-10 h-10 bg-white shadow-lg border border-gray-200 rounded-full flex items-center justify-center hover:bg-gray-50 transition-all opacity-0 group-hover/carousel:opacity-100 focus:opacity-100"
                    >
                      <ChevronRight className="w-5 h-5 text-gray-700" />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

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
