"use client"

import { ProductListing } from '@/components/shop/product-listing'
import { useWishlist } from '@/contexts/wishlist-context'

export default function WishlistPage() {
  const { ids } = useWishlist()

  return (
    <ProductListing
      endpoint="/api/products/all"
      onlyIds={ids}
      eyebrow="Saved for later"
      title="Your wishlist"
      description="Tap the heart on any product to save it here. Your wishlist is kept in this browser."
      listTitle="Saved products"
      emptyMessage="Your wishlist is empty. Tap the heart on a product to save it."
    />
  )
}
