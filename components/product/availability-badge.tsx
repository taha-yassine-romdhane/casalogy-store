"use client"

import { Clock } from 'lucide-react'
import { AvailabilityInfo, getAvailability } from '@/lib/availability'
import { DropCountdownText, useDropCountdown } from '@/components/product/drop-countdown'

/**
 * Badge for product cards: drop countdown, "Pre-order" or "Sold out".
 * Renders nothing for a product that is simply available.
 */
export function AvailabilityBadge({ product, className = '' }: { product: AvailabilityInfo; className?: string }) {
  // Re-render every second while a drop is pending so the badge disappears on time.
  const pending = useDropCountdown(product.dropAt)
  const availability = pending ? 'drop' : getAvailability({ ...product, dropAt: null })
  const base = `inline-flex items-center gap-1 font-medium px-2 py-1 rounded-full text-xs ${className}`

  if (availability === 'drop' && product.dropAt) {
    return (
      <span className={`${base} bg-[#282828] text-white`}>
        <Clock className="w-3 h-3" />
        <DropCountdownText dropAt={product.dropAt} />
      </span>
    )
  }
  if (availability === 'preorder') {
    return <span className={`${base} bg-blue-100 text-blue-800`}>Pre-order</span>
  }
  if (availability === 'soldout') {
    return <span className={`${base} bg-gray-200 text-gray-700`}>Sold out</span>
  }
  return null
}
