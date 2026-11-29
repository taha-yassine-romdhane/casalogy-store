"use client"

import { useState, useEffect, useCallback, useRef, Suspense } from 'react'
import { AvailabilityBadge } from '@/components/product/availability-badge'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Search, X, Loader2, PackageSearch } from 'lucide-react'

interface Product {
  id: string
  name: string
  slug: string
  shortDescription?: string
  price: number
  comparePrice?: number
  rating: number
  reviews: number
  colors: { name: string; code: string }[]
  sizes: string[]
  mainImage?: string | null
  isOnSale?: boolean
  totalStock?: number
  dropAt?: string | null
  isPreOrder?: boolean
  isFeatured?: boolean
  gender?: string
  category?: { name: string; slug: string }
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg key={star} className={`w-3 h-3 ${star <= Math.round(rating) ? 'text-amber-400' : 'text-gray-200'}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
      {rating > 0 && <span className="text-xs text-gray-500 ml-0.5">{rating.toFixed(1)}</span>}
    </div>
  )
}

function ProductCard({ product }: { product: Product }) {
  const discount = product.comparePrice
    ? Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)
    : 0

  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="relative aspect-[3/4] bg-gray-100 rounded-xl overflow-hidden mb-3">
        {product.mainImage ? (
          <Image
            src={product.mainImage}
            alt={product.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <PackageSearch className="w-12 h-12 text-gray-300" />
          </div>
        )}
        {discount > 0 && (
          <span className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
            -{discount}%
          </span>
        )}
        {product.isFeatured && !discount && (
          <span className="absolute top-2 left-2 bg-[#282828] text-white text-xs font-bold px-2 py-0.5 rounded-full">
            Featured
          </span>
        )}
        <AvailabilityBadge product={product} className="absolute top-2 right-2" />
      </div>
      <div className="space-y-1">
        {product.category && (
          <p className="text-xs text-gray-400 uppercase tracking-wide">{product.category.name}</p>
        )}
        <h3 className="text-sm font-semibold text-[#282828] leading-snug group-hover:text-gray-600 transition-colors line-clamp-2">
          {product.name}
        </h3>
        <StarRating rating={product.rating} />
        <div className="flex items-center gap-2 pt-0.5">
          <span className="text-sm font-bold text-[#282828]">{product.price.toFixed(0)} TND</span>
          {product.comparePrice && (
            <span className="text-xs text-gray-400 line-through">{product.comparePrice.toFixed(0)} TND</span>
          )}
        </div>
        {product.colors.length > 0 && (
          <div className="flex items-center gap-1 pt-1">
            {product.colors.slice(0, 5).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="w-3.5 h-3.5 rounded-full border border-gray-200 inline-block flex-shrink-0"
                style={{ backgroundColor: c.code || '#ccc' }}
              />
            ))}
            {product.colors.length > 5 && (
              <span className="text-xs text-gray-400">+{product.colors.length - 5}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  )
}

function SearchPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  const initialQuery = searchParams.get('q') || ''
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  const performSearch = useCallback(async (q: string) => {
    if (!q.trim() || q.trim().length < 2) {
      setResults([])
      setSearched(false)
      return
    }
    setLoading(true)
    setSearched(true)
    try {
      const res = await fetch(`/api/products/search?q=${encodeURIComponent(q.trim())}`)
      const data = await res.json()
      setResults(data.products || [])
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (initialQuery) {
      performSearch(initialQuery)
    }
    inputRef.current?.focus()
  }, [initialQuery, performSearch])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (q.length >= 2) {
      router.push(`/search?q=${encodeURIComponent(q)}`)
      performSearch(q)
    }
  }

  const handleClear = () => {
    setQuery('')
    setResults([])
    setSearched(false)
    router.push('/search')
    inputRef.current?.focus()
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Search header */}
      <div className="border-b border-gray-100 bg-white sticky top-[72px] z-20">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <form onSubmit={handleSubmit} className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scrubs, lab coats, colors, categories…"
              className="w-full pl-12 pr-12 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-[#282828] text-sm focus:outline-none focus:border-[#282828] focus:bg-white transition-all"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={handleClear}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Loader2 className="w-8 h-8 text-[#282828] animate-spin" />
            <p className="text-gray-500 text-sm">Searching…</p>
          </div>
        )}

        {/* Results */}
        {!loading && searched && (
          <>
            <p className="text-sm text-gray-500 mb-6">
              {results.length > 0
                ? `${results.length} result${results.length === 1 ? '' : 's'} for "${initialQuery || query}"`
                : `No results for "${initialQuery || query}"`}
            </p>

            {results.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-8">
                {results.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
                <PackageSearch className="w-16 h-16 text-gray-200" />
                <h2 className="text-xl font-bold text-[#282828]">Nothing found</h2>
                <p className="text-gray-500 text-sm max-w-sm">
                  Try a different keyword — for example "scrub", "lab coat", or a color name.
                </p>
                <Link
                  href="/scrubs"
                  className="mt-2 px-6 py-2.5 bg-[#282828] text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors"
                >
                  Browse all products
                </Link>
              </div>
            )}
          </>
        )}

        {/* Empty — no search yet */}
        {!loading && !searched && (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
            <Search className="w-14 h-14 text-gray-200" />
            <h2 className="text-xl font-bold text-[#282828]">Search our collection</h2>
            <p className="text-gray-500 text-sm max-w-sm">
              Find scrubs, lab coats, and medical wear by name, color, or category.
            </p>
            <div className="flex flex-wrap gap-2 justify-center mt-2">
              {['Scrubs', 'Lab coat', 'Hijebi', 'Women', 'Men'].map((term) => (
                <button
                  key={term}
                  onClick={() => {
                    setQuery(term)
                    router.push(`/search?q=${encodeURIComponent(term)}`)
                    performSearch(term)
                  }}
                  className="px-3 py-1.5 border border-gray-200 rounded-full text-sm text-[#282828] hover:border-[#282828] transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#282828] animate-spin" />
      </div>
    }>
      <SearchPageContent />
    </Suspense>
  )
}
