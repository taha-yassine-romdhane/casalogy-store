"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, PackageSearch, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CardProduct, ProductCard, ProductCardSkeleton } from '@/components/product/product-card'
import { NewsletterForm } from '@/components/layout/newsletter-form'

interface ListProduct extends CardProduct {
  audience?: 'women' | 'men' | 'hijebi' | 'unisex'
  isFeatured?: boolean
  createdAt?: string
}

export interface ProductListingProps {
  /** API route returning { products } in the shared card shape */
  endpoint: string
  eyebrow?: string
  title: string
  description?: string
  /** Heading above the grid, e.g. "All products" */
  listTitle?: string
  /** Which mobile tab is the current page */
  activeTab?: string
  /** Shown instead of the default text when the list is empty */
  emptyMessage?: string
  /** Keep only these products (wishlist) */
  onlyIds?: string[]
}

const TABS = [
  { href: '/shop', label: 'All products' },
  { href: '/scrubs', label: 'Scrubs' },
  { href: '/hijebi-scrubs', label: 'Hijebi' },
  { href: '/lab-coats', label: 'Lab coats' },
  { href: '/women', label: 'Women' },
  { href: '/men', label: 'Men' },
  { href: '/new-arrivals', label: 'New' },
]

const AUDIENCES = [
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
  { value: 'hijebi', label: 'Hijebi' },
  { value: 'unisex', label: 'Unisex' },
] as const

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
] as const

type SortValue = (typeof SORTS)[number]['value']

const POINTS = [
  { title: 'Designed for movement', text: 'Performance fabrics that stay comfortable throughout long shifts.' },
  { title: 'Practical by default', text: 'Useful pockets, dependable coverage, and easy-care construction.' },
  { title: 'Made close to home', text: "Locally produced for Tunisia's healthcare community." },
]

function Checkbox({
  label,
  count,
  checked,
  onChange,
}: {
  label: string
  count?: number
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5 text-sm text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded-[2px] accent-[#385f58]"
      />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-[#929894]">{count}</span>}
    </label>
  )
}

export function ProductListing({
  endpoint,
  eyebrow = 'Made in Tunisia',
  title,
  description,
  listTitle = 'All products',
  activeTab,
  emptyMessage,
  onlyIds,
}: ProductListingProps) {
  const [products, setProducts] = useState<ListProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [audiences, setAudiences] = useState<string[]>([])
  const [onSale, setOnSale] = useState(false)
  const [inStock, setInStock] = useState(false)
  const [maxPrice, setMaxPrice] = useState<number | null>(null)
  const [sort, setSort] = useState<SortValue>('featured')
  const [drawerOpen, setDrawerOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(endpoint)
      if (!response.ok) throw new Error(`Request failed (${response.status})`)
      const data = await response.json()
      setProducts(Array.isArray(data.products) ? data.products : [])
    } catch (err) {
      console.error('Error loading products:', err)
      setError('We could not load the products. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [endpoint])

  useEffect(() => {
    load()
  }, [load])

  // Lock page scroll behind the mobile filter drawer
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  const pool = useMemo(
    () => (onlyIds ? products.filter((p) => onlyIds.includes(p.id)) : products),
    [products, onlyIds],
  )

  const priceBounds = useMemo(() => {
    if (pool.length === 0) return { min: 0, max: 0 }
    const prices = pool.map((p) => p.price)
    return { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) }
  }, [pool])

  const audienceCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    pool.forEach((p) => {
      if (p.audience) counts[p.audience] = (counts[p.audience] ?? 0) + 1
    })
    return counts
  }, [pool])

  const priceLimit = maxPrice ?? priceBounds.max

  const visible = useMemo(() => {
    const filtered = pool.filter((p) => {
      if (audiences.length > 0 && !audiences.includes(p.audience ?? '')) return false
      if (onSale && !p.isOnSale) return false
      if (inStock && !p.isPreOrder && (p.totalStock ?? 0) <= 0) return false
      if (p.price > priceLimit) return false
      return true
    })
    const sorted = [...filtered]
    switch (sort) {
      case 'newest':
        sorted.sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
        break
      case 'price-asc':
        sorted.sort((a, b) => a.price - b.price)
        break
      case 'price-desc':
        sorted.sort((a, b) => b.price - a.price)
        break
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating)
        break
      default:
        // Featured: badges first (best seller, new, popular), then the newest
        sorted.sort((a, b) => Number(!!b.badge) - Number(!!a.badge) || Number(!!b.isFeatured) - Number(!!a.isFeatured))
    }
    return sorted
  }, [pool, audiences, onSale, inStock, priceLimit, sort])

  const hasFilters = audiences.length > 0 || onSale || inStock || (maxPrice !== null && maxPrice < priceBounds.max)
  const reset = () => {
    setAudiences([])
    setOnSale(false)
    setInStock(false)
    setMaxPrice(null)
  }

  const countLabel = `${visible.length} product${visible.length === 1 ? '' : 's'}`

  const filters = (
    <div>
      <div className="flex items-center justify-between border-b border-line pb-4">
        <h2 className="text-base text-ink">Filters</h2>
        <button
          type="button"
          onClick={reset}
          disabled={!hasFilters}
          className="text-xs text-[#5d6d67] underline underline-offset-2 hover:text-ink disabled:opacity-50"
        >
          Reset
        </button>
      </div>

      <fieldset className="border-b border-line py-5">
        <legend className="mb-2 float-left w-full text-sm text-ink">Designed for</legend>
        {AUDIENCES.filter((a) => (audienceCounts[a.value] ?? 0) > 0).map((a) => (
          <Checkbox
            key={a.value}
            label={a.label}
            count={audienceCounts[a.value]}
            checked={audiences.includes(a.value)}
            onChange={(checked) =>
              setAudiences((prev) => (checked ? [...prev, a.value] : prev.filter((v) => v !== a.value)))
            }
          />
        ))}
      </fieldset>

      <fieldset className="border-b border-line py-5">
        <legend className="mb-2 float-left w-full text-sm text-ink">Availability</legend>
        <Checkbox label="On sale" checked={onSale} onChange={setOnSale} />
        <Checkbox label="In stock" checked={inStock} onChange={setInStock} />
      </fieldset>

      {priceBounds.max > priceBounds.min && (
        <div className="py-5">
          <label htmlFor="price-range" className="text-sm text-ink">
            Price <span className="text-muted">· up to {priceLimit} TND</span>
          </label>
          <input
            id="price-range"
            type="range"
            min={priceBounds.min}
            max={priceBounds.max}
            step={1}
            value={priceLimit}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="mt-4 block h-1 w-full cursor-pointer accent-[#1f2927]"
          />
          <div className="mt-3 flex justify-between text-xs text-muted">
            <span>{priceBounds.min} TND</span>
            <span>{priceBounds.max} TND</span>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="bg-white">
      {/* Page hero */}
      <section className="border-b border-[#e3e5e2] bg-[#f6f7f5]">
        <div className="mx-auto max-w-[1400px] px-4 pb-6 pt-10 lg:px-8 lg:py-14">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#64736c]">{eyebrow}</p>
              <h1 className="mt-3 text-4xl font-normal leading-10 tracking-[-0.045em] text-ink lg:text-5xl lg:leading-none">{title}</h1>
              {description && <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{description}</p>}
            </div>
            <ul className="flex gap-5 text-xs text-muted">
              {['Local production', 'Easy exchanges'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-pine" /> {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Mobile category tabs */}
          <nav aria-label="Categories" className="scrollbar-hide -mx-4 mt-8 overflow-x-auto px-4 lg:hidden">
            <ul className="flex min-w-max border-b border-line">
              {TABS.map((tab) => (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    aria-current={tab.href === activeTab ? 'page' : undefined}
                    className={cn(
                      '-mb-px block border-b-2 px-5 py-3 text-sm',
                      tab.href === activeTab ? 'border-ink text-ink' : 'border-transparent text-muted',
                    )}
                  >
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {/* Toolbar + filters + grid */}
      <section className="mx-auto max-w-[1400px] px-4 py-10 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base text-ink">{listTitle}</h2>
            <p className="mt-1 text-xs text-muted" aria-live="polite">
              {loading ? 'Loading…' : countLabel}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-[42px] items-center gap-2 rounded-md border border-[#d3d7d2] bg-white px-4 text-sm text-ink lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" /> Filters
              {hasFilters && <span className="h-1.5 w-1.5 rounded-full bg-pine" />}
            </button>
            <div className="relative">
              <label htmlFor="sort" className="sr-only">
                Sort products
              </label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortValue)}
                className="h-[42px] min-w-[172px] appearance-none rounded-md border border-[#d3d7d2] bg-white pl-4 pr-10 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink" />
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-8">
          <aside className="hidden w-[220px] flex-shrink-0 lg:block">{filters}</aside>

          <div className="min-w-0 flex-1">
            {error ? (
              <div className="rounded-2xl border border-line bg-paper px-6 py-16 text-center">
                <p className="text-ink">{error}</p>
                <button
                  type="button"
                  onClick={load}
                  className="mt-5 rounded-full bg-ink px-6 py-2.5 text-sm text-white hover:bg-char"
                >
                  Try again
                </button>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 gap-x-4 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="rounded-2xl border border-line bg-paper px-6 py-16 text-center">
                <PackageSearch className="mx-auto h-10 w-10 text-muted/60" />
                <p className="mt-4 text-ink">
                  {pool.length === 0
                    ? emptyMessage ?? 'No products here yet. New pieces are on the way.'
                    : 'No products match these filters.'}
                </p>
                {pool.length > 0 ? (
                  <button type="button" onClick={reset} className="mt-5 rounded-full bg-ink px-6 py-2.5 text-sm text-white hover:bg-char">
                    Reset filters
                  </button>
                ) : (
                  <Link href="/shop" className="mt-5 inline-block rounded-full bg-ink px-6 py-2.5 text-sm text-white hover:bg-char">
                    Shop all products
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-x-4 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((product, index) => (
                  <ProductCard key={product.id} product={product} priority={index < 3} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Why Casalogy */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-[1396px] gap-10 px-4 py-16 md:grid-cols-3 lg:px-8">
          {POINTS.map((point, index) => (
            <div key={point.title} className="border-t border-white/20 pt-5">
              <p className="text-xs text-[#9cb9ae]">0{index + 1}</p>
              <h3 className="mt-4 text-xl font-normal leading-7">{point.title}</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-white/60">{point.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto max-w-[1400px] px-4 py-16 lg:px-8 lg:py-20">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-6 rounded-xl bg-mist px-6 py-10 md:flex-row md:items-center md:justify-between md:px-10">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#65736d]">Casalogy updates</p>
            <p className="mt-2 text-2xl leading-8 text-ink">New colors and practical fit advice.</p>
          </div>
          <div className="w-full md:max-w-md">
            <NewsletterForm variant="box" source="shop" />
          </div>
        </div>
      </section>

      {/* Mobile filter drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filter products">
          <button type="button" aria-label="Close filters" className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-white">
            <div className="flex items-center justify-between px-6 pb-4 pt-7">
              <p className="text-xl text-ink">Filter products</p>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close filters" className="p-1">
                <X className="h-5 w-5 text-ink" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 pb-6">{filters}</div>
            <div className="border-t border-line p-6">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="h-12 w-full rounded-md bg-ink text-sm text-white hover:bg-char"
              >
                Show {countLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
