"use client"

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Heart, Package, ShoppingBag, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWishlist } from '@/contexts/wishlist-context'
import { getAvailability } from '@/lib/availability'
import { AvailabilityBadge } from '@/components/product/availability-badge'
import { useDropCountdown } from '@/components/product/drop-countdown'
import { QuickAddModal } from '@/components/product/quick-add-modal'

/** What a card needs; matches ProductCardData from lib/product-cards.ts as sent over JSON. */
export interface CardProduct {
  id: string
  name: string
  slug: string
  price: number
  comparePrice?: number
  rating: number
  reviews: number
  colors: { name: string; code: string }[]
  mainImage: string | null
  isOnSale?: boolean
  badge?: string | null
  label?: string
  totalStock?: number
  dropAt?: string | Date | null
  isPreOrder?: boolean
}

interface ProductCardProps {
  product: CardProduct
  /**
   * "shop": bordered card with rating stars and an "Add to bag" button (home page collections).
   * "list": borderless card with wishlist heart and badge (product lists, search, wishlist).
   */
  variant?: 'shop' | 'list'
  /** Load the image eagerly for cards above the fold */
  priority?: boolean
  className?: string
}

export function WishlistButton({ productId, className }: { productId: string; className?: string }) {
  const { has, toggle } = useWishlist()
  const saved = has(productId)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        toggle(productId)
      }}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm transition-transform hover:scale-105',
        className,
      )}
    >
      <Heart className={cn('h-4 w-4', saved ? 'fill-red-500 text-red-500' : 'text-ink')} />
    </button>
  )
}

function Price({ product }: { product: CardProduct }) {
  const firstColor = product.colors[0]
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[15px] text-ink">{product.price.toFixed(2)} TND</span>
        {product.comparePrice && product.comparePrice > product.price && (
          <span className="text-xs text-subtle line-through">{product.comparePrice.toFixed(2)} TND</span>
        )}
      </p>
      {firstColor && (
        <span
          title={firstColor.name}
          className="h-3.5 w-3.5 flex-shrink-0 rounded-full border border-black/10"
          style={{ backgroundColor: firstColor.code }}
        />
      )}
    </div>
  )
}

export function ProductCard({ product, variant = 'list', priority = false, className }: ProductCardProps) {
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  // Re-render while a drop is pending so the button unlocks on time
  const dropPending = !!useDropCountdown(product.dropAt)
  const availability = dropPending ? 'drop' : getAvailability({ ...product, dropAt: null })
  const canBuy = availability === 'available' || availability === 'preorder'
  const href = `/products/${product.slug}`

  const image = (
    <>
      {product.mainImage ? (
        <Image
          src={product.mainImage}
          alt={product.name}
          fill
          priority={priority}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <Package className="h-12 w-12 text-muted/40" />
        </span>
      )}
    </>
  )

  const quickAdd = quickAddOpen && (
    <QuickAddModal
      productSlug={product.slug}
      productName={product.name}
      productImage={product.mainImage}
      onClose={() => setQuickAddOpen(false)}
    />
  )

  const buyLabel =
    availability === 'soldout' ? 'Sold out' : availability === 'drop' ? 'Coming soon' : availability === 'preorder' ? 'Pre-order' : null

  if (variant === 'shop') {
    return (
      <article className={cn('group flex flex-col overflow-hidden rounded-2xl border border-[#e9e9e4] bg-white', className)}>
        <Link href={href} className="relative block aspect-[4/5] overflow-hidden bg-[#f6f6f2]">
          {image}
          <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {product.isOnSale && (
              <span className="rounded-full bg-[#263f3b] px-2.5 py-1 text-[10px] leading-[15px] uppercase tracking-[0.12em] text-white">
                Sale
              </span>
            )}
            <AvailabilityBadge product={product} className="!rounded-full !text-[10px] uppercase tracking-[1px]" />
          </span>
        </Link>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex h-4 items-center gap-1.5 text-xs text-muted">
            {product.reviews > 0 && (
              <>
                <span className="flex" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star
                      key={i}
                      className={cn('h-3 w-3', i < Math.round(product.rating) ? 'fill-[#ffb900] text-[#ffb900]' : 'fill-[#e5e7eb] text-[#e5e7eb]')}
                    />
                  ))}
                </span>
                <span>
                  <span className="sr-only">Rated </span>
                  {product.rating.toFixed(1)}
                </span>
              </>
            )}
          </div>
          <h3 className="mt-2 min-h-[42px] text-[15px] leading-[21px] text-ink">
            <Link href={href} className="line-clamp-2 hover:underline">
              {product.name}
            </Link>
          </h3>
          <div className="mt-3">
            <Price product={product} />
          </div>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            disabled={!canBuy}
            className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm text-white transition-colors hover:bg-char disabled:cursor-not-allowed disabled:bg-muted/40"
          >
            {buyLabel ?? (
              <>
                <ShoppingBag className="h-3.5 w-3.5" /> Add to bag
              </>
            )}
          </button>
        </div>
        {quickAdd}
      </article>
    )
  }

  return (
    <article className={cn('group flex flex-col', className)}>
      <div className="relative">
        <Link href={href} className="relative block aspect-[4/5] overflow-hidden rounded-[10px] bg-stone">
          {image}
        </Link>
        <span className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {product.badge && (
            <span className="rounded-[4px] bg-white px-2.5 py-1.5 text-[10px] leading-[15px] uppercase tracking-[0.08em] text-ink shadow-sm">
              {product.badge}
            </span>
          )}
          <AvailabilityBadge product={product} className="!rounded-[4px] !text-[10px] uppercase tracking-[1px]" />
        </span>
        <WishlistButton productId={product.id} className="absolute right-3 top-3" />
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 text-xs text-[#747c78]">
        <span className="truncate">{product.label}</span>
        {product.reviews > 0 && (
          <span className="flex flex-shrink-0 items-center gap-1">
            <span className="text-[#b17a26]" aria-hidden="true">★</span>
            <span className="sr-only">Rated </span>
            {product.rating.toFixed(1)}
          </span>
        )}
      </div>
      <h3 className="mt-1.5 min-h-[48px] text-[15px] leading-6 text-ink">
        <Link href={href} className="line-clamp-2 hover:underline">
          {product.name}
        </Link>
      </h3>
      <div className="mt-2">
        <Price product={product} />
      </div>
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        disabled={!canBuy}
        className="mt-3 flex h-10 w-full items-center justify-center rounded-md border border-[#cdd1cd] bg-transparent text-sm text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:text-muted lg:hidden"
      >
        {buyLabel ?? 'Select size'}
      </button>
      {quickAdd}
    </article>
  )
}

/** Placeholder with the same proportions as a card, shown while products load. */
export function ProductCardSkeleton({ variant = 'list' }: { variant?: 'shop' | 'list' }) {
  return (
    <div className={cn('animate-pulse', variant === 'shop' && 'overflow-hidden rounded-2xl border border-line bg-white')}>
      <div className={cn('aspect-[4/5] bg-mist', variant === 'list' && 'rounded-lg')} />
      <div className={cn('space-y-3', variant === 'shop' ? 'p-4' : 'pt-4')}>
        <div className="h-3 w-1/3 rounded bg-mist" />
        <div className="h-4 w-3/4 rounded bg-mist" />
        <div className="h-4 w-1/2 rounded bg-mist" />
      </div>
    </div>
  )
}
