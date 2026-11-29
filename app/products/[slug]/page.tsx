"use client"

import { useState, useEffect } from 'react'
import { DropCountdown, useDropCountdown } from '@/components/product/drop-countdown'
import { isDropPending, LOW_STOCK_LIMIT, MAX_ORDER_QTY } from '@/lib/availability'
import { useParams } from 'next/navigation'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Ruler,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useCart } from '@/contexts/cart-context'
import { useAuth } from '@/contexts/auth-context'
import { trackViewContent } from '@/lib/facebook-pixel'
import { SuggestedProducts } from '@/components/product/suggested-products'
import { WishlistButton } from '@/components/product/product-card'
import { cn } from '@/lib/utils'

interface ProductImage {
  id: string
  url: string
  altText?: string
  isMain: boolean
}

interface Size {
  id: string
  sizeId: string
  sizeName: string
  sizeLabel: string
  sku: string
  price: number
  quantity: number
  isActive: boolean
}

interface ColorVariant {
  id: string
  colorName: string
  colorCode: string
  pantoneCode?: string
  images: ProductImage[]
  sizes: Size[]
  totalStock: number
}

interface Review {
  id: string
  rating: number
  title?: string
  comment?: string
  isVerified: boolean
  createdAt: string
  user: {
    name: string
  }
}

interface Product {
  id: string
  name: string
  slug: string
  description?: string
  shortDescription?: string
  sku: string
  price: number
  comparePrice?: number
  dropAt?: string | null
  isPreOrder?: boolean
  trackQuantity: boolean
  isFeatured: boolean
  fabricType?: string
  pocketCount?: number
  gender?: string
  metaTitle?: string
  metaDescription?: string
  category: {
    name: string
    slug: string
  }
  rating: number
  reviewCount: number
  reviews: Review[]
  colorVariants: ColorVariant[]
  allSizes: Array<{
    id: string
    name: string
    label: string
    category: string
  }>
  totalStock: number
  isOnSale: boolean
  createdAt: string
  updatedAt: string
}

export default function ProductPage() {
  const params = useParams()
  const { user } = useAuth()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedColorIndex, setSelectedColorIndex] = useState(0)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [selectedSize, setSelectedSize] = useState<string>('')
  const [quantity, setQuantity] = useState(1)
  const [isAddingToCart, setIsAddingToCart] = useState(false)
  const [customization, setCustomization] = useState('')
  const [showCustomization, setShowCustomization] = useState(false)
  const [availableLogos, setAvailableLogos] = useState<{ id: string; name: string; url: string }[]>([])
  const [selectedLogoId, setSelectedLogoId] = useState<string | null>(null)

  // Review form state
  const [reviewRating, setReviewRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [reviewTitle, setReviewTitle] = useState('')
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [reviewSuccess, setReviewSuccess] = useState(false)
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null)
  const [visibleReviews, setVisibleReviews] = useState(5)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  // Message shown under the buy button instead of a browser pop-up
  const [notice, setNotice] = useState<string | null>(null)
  const [justAdded, setJustAdded] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const { addItem } = useCart()

  // Ticks every second while a drop is pending, so the page unlocks on time
  useDropCountdown(product?.dropAt)
  const dropLocked = isDropPending(product?.dropAt)
  const isPreOrder = !!product?.isPreOrder

  useEffect(() => {
    fetch('/api/logos')
      .then(res => res.json())
      .then(data => setAvailableLogos(data.logos || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (params.slug) {
      fetchProduct(params.slug as string)
    }
  }, [params.slug])

  const fetchProduct = async (slug: string) => {
    try {
      setLoading(true)
      const response = await fetch(`/api/products/${slug}`)
      
      if (!response.ok) {
        if (response.status === 404) {
          setError('Product not found')
        } else {
          throw new Error(`HTTP error! status: ${response.status}`)
        }
        return
      }
      
      const data = await response.json()
      setProduct(data.product)

      // Track ViewContent event with Facebook Pixel
      if (data.product) {
        trackViewContent({
          name: data.product.name,
          category: data.product.category?.name,
          id: data.product.id,
          price: data.product.price,
          currency: 'TND'
        })
      }

      // Reset selections when product loads
      setSelectedColorIndex(0)
      setSelectedImageIndex(0)
      setSelectedSize('')
      setQuantity(1)
      setCustomization('')
      setShowCustomization(false)
    } catch (error) {
      console.error('Error fetching product:', error)
      setError('Failed to load product. Please try again later.')
    } finally {
      setLoading(false)
    }
  }

  const handleColorChange = (colorIndex: number) => {
    setSelectedColorIndex(colorIndex)
    setSelectedImageIndex(0)
    setSelectedSize('') // Reset size selection when color changes
    setQuantity(1)
    setNotice(null)
  }

  const handleImageChange = (imageIndex: number) => {
    setSelectedImageIndex(imageIndex)
  }

  const handleAddToCart = async () => {
    if (!product || dropLocked) return
    setNotice(null)
    if (!selectedSize) {
      setNotice('Please choose a size first.')
      return
    }

    const selectedColorVariant = product.colorVariants[selectedColorIndex]
    const selectedSizeVariant = selectedColorVariant.sizes.find(s => s.sizeName === selectedSize)

    if (!selectedSizeVariant) {
      setNotice('That size is not available in this colour.')
      return
    }

    if (!isPreOrder && selectedSizeVariant.quantity < quantity) {
      setNotice(`Only ${selectedSizeVariant.quantity} left in this size.`)
      return
    }

    setIsAddingToCart(true)

    try {
      // Get main image from the selected color variant
      const mainImage = selectedColorVariant.images.find(img => img.isMain)?.url ||
                        selectedColorVariant.images[0]?.url || null

      const logoPrice = selectedLogoId ? 5 : 0
      const textPrice = customization.trim() ? 7 : 0
      const customizationPrice = logoPrice + textPrice || undefined

      await addItem({
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        price: selectedSizeVariant.price,
        color: selectedColorVariant.colorName,
        size: selectedSize,
        quantity: quantity,
        image: mainImage ?? undefined,
        maxQuantity: isPreOrder ? MAX_ORDER_QTY : selectedSizeVariant.quantity,
        isPreOrder: isPreOrder || undefined,
        customization: [
          selectedLogoId ? `Logo: ${availableLogos.find(l => l.id === selectedLogoId)?.name}` : '',
          customization.trim()
        ].filter(Boolean).join(' | ') || undefined,
        customizationPrice,
      })

      // Reset customization after adding to cart
      setCustomization('')
      setShowCustomization(false)
      setSelectedLogoId(null)
      setJustAdded(true)
      setTimeout(() => setJustAdded(false), 2000)
    } catch (error) {
      console.error('Error adding to cart:', error)
      setNotice('We could not add this to your bag. Please try again.')
    } finally {
      setIsAddingToCart(false)
    }
  }

  const getMaxQuantity = () => {
    if (!product || !selectedSize) return 1
    
    const selectedColorVariant = product.colorVariants[selectedColorIndex]
    const selectedSizeVariant = selectedColorVariant.sizes.find(s => s.sizeName === selectedSize)
    
    if (!selectedSizeVariant) return 1
    return isPreOrder ? MAX_ORDER_QTY : Math.min(selectedSizeVariant.quantity, MAX_ORDER_QTY)
  }

  // Remaining pieces of the selected size, only when few are left
  const getLowStockCount = () => {
    if (!product || !selectedSize || isPreOrder) return null
    const sizeVariant = product.colorVariants[selectedColorIndex]?.sizes.find(s => s.sizeName === selectedSize)
    if (!sizeVariant || sizeVariant.quantity <= 0 || sizeVariant.quantity > LOW_STOCK_LIMIT) return null
    return sizeVariant.quantity
  }

  const getSelectedVariantPrice = () => {
    if (!product || !selectedSize) return product?.price || 0
    
    const selectedColorVariant = product.colorVariants[selectedColorIndex]
    const selectedSizeVariant = selectedColorVariant.sizes.find(s => s.sizeName === selectedSize)
    
    return selectedSizeVariant?.price || product.price
  }

  const isSelectedSizeInStock = (sizeName: string) => {
    if (!product) return false
    
    const selectedColorVariant = product.colorVariants[selectedColorIndex]
    const sizeVariant = selectedColorVariant.sizes.find(s => s.sizeName === sizeName)
    
    return !!sizeVariant && sizeVariant.isActive && (isPreOrder || sizeVariant.quantity > 0)
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!product || !user) return
    setSubmittingReview(true)
    setReviewError(null)
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id, rating: reviewRating, title: reviewTitle, comment: reviewComment })
      })
      const data = await res.json()
      if (!res.ok) {
        setReviewError(data.error || 'Failed to submit review')
        return
      }
      setReviewSuccess(true)
      setReviewTitle('')
      setReviewComment('')
      setReviewRating(5)
      // Refresh product to show new review
      await fetchProduct(product.slug)
    } catch {
      setReviewError('Failed to submit review. Please try again.')
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleDeleteReview = async (reviewId: string) => {
    setConfirmDeleteId(null)
    setDeletingReviewId(reviewId)
    try {
      await fetch(`/api/reviews?id=${reviewId}`, { method: 'DELETE' })
      if (product) await fetchProduct(product.slug)
      setReviewSuccess(false)
    } finally {
      setDeletingReviewId(null)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1396px] animate-pulse px-4 py-8 lg:px-8" aria-busy="true" aria-label="Loading product">
        <div className="h-3 w-56 rounded bg-mist" />
        <div className="mt-6 grid gap-10 lg:grid-cols-[1.174fr_1fr] lg:gap-16">
          <div className="aspect-[4/5] rounded-3xl bg-mist" />
          <div className="space-y-5">
            <div className="h-3 w-40 rounded bg-mist" />
            <div className="h-10 w-3/4 rounded bg-mist" />
            <div className="h-8 w-32 rounded bg-mist" />
            <div className="h-24 rounded-2xl bg-mist" />
            <div className="h-32 rounded-2xl bg-mist" />
            <div className="h-14 rounded-full bg-mist" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="text-center">
          <p className="text-2xl text-ink">{error || 'Product not found'}</p>
          <p className="mt-3 text-sm text-muted">It may have been removed, or the link may be wrong.</p>
          <Link href="/shop" className="mt-6 inline-block rounded-full bg-ink px-7 py-3 text-sm text-white hover:bg-char">
            Browse all products
          </Link>
        </div>
      </div>
    )
  }

  const currentColorVariant = product.colorVariants[selectedColorIndex]
  // Sold out: no size of any colour can be bought (pre-orders never sell out)
  const soldOut = !isPreOrder && !product.colorVariants.some(cv => cv.sizes.some(sz => sz.isActive && sz.quantity > 0))
  const currentImages = currentColorVariant?.images || []
  const currentImage = currentImages[selectedImageIndex]

  const money = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(2))
  const unitPrice = getSelectedVariantPrice()
  const logoPrice = selectedLogoId ? 5 : 0
  const textPrice = customization.trim() ? 7 : 0
  const personalizationPrice = logoPrice + textPrice
  const lineTotal = (unitPrice + personalizationPrice) * quantity
  const discountPercent =
    product.comparePrice && product.comparePrice > unitPrice
      ? Math.round(((product.comparePrice - unitPrice) / product.comparePrice) * 100)
      : 0
  const lowStockCount = getLowStockCount()
  const maxQuantity = getMaxQuantity()
  const myReview = user ? product.reviews.find(r => r.user.name === `${user.firstName} ${user.lastName}`) : null

  const showPrevImage = () => handleImageChange(selectedImageIndex > 0 ? selectedImageIndex - 1 : currentImages.length - 1)
  const showNextImage = () => handleImageChange(selectedImageIndex < currentImages.length - 1 ? selectedImageIndex + 1 : 0)

  const buyDisabled = !selectedSize || isAddingToCart || dropLocked || soldOut
  const buyLabel = dropLocked
    ? 'Available soon'
    : soldOut
      ? 'Sold out'
      : !selectedSize
        ? 'Choose a size to continue'
        : justAdded
          ? 'Added to your bag'
          : `${isPreOrder ? 'Pre-order' : 'Add to bag'} · ${money(lineTotal)} TND`

  const buyButton = (className: string) => (
    <button
      type="button"
      onClick={handleAddToCart}
      disabled={buyDisabled}
      className={cn(
        'flex w-full items-center justify-center gap-3 rounded-full text-white shadow-lg transition-colors',
        buyDisabled ? 'cursor-not-allowed bg-[#737a76]' : justAdded ? 'bg-pine' : 'bg-ink hover:bg-char',
        className,
      )}
    >
      {isAddingToCart ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : justAdded ? (
        <Check className="h-5 w-5" />
      ) : (
        <ShoppingBag className="h-5 w-5" />
      )}
      {buyLabel}
    </button>
  )

  const stars = (rating: number, size: string, gap = 'gap-0.5') => (
    <span className={cn('flex', gap)} aria-hidden="true">
      {[0, 1, 2, 3, 4].map(i => (
        <Star key={i} className={cn(size, i < Math.round(rating) ? 'fill-[#fdc700] text-[#fdc700]' : 'fill-[#e5e7eb] text-[#e5e7eb]')} />
      ))}
    </span>
  )

  const fieldClass =
    'w-full rounded-xl border border-field bg-white px-4 py-3 text-sm text-ink placeholder:text-[#a1a7a2] focus:border-ink focus:outline-none'

  return (
    <div className="bg-paper pb-24 lg:pb-0">
      <div className="mx-auto max-w-[1396px] px-4 py-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#777d79]">
          <Link href="/" className="hover:text-ink">Home</Link>
          <span>/</span>
          <Link href={`/category/${product.category.slug}`} className="hover:text-ink">{product.category.name}</Link>
          <span>/</span>
          <span className="truncate text-ink">{product.name}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.174fr_1fr] lg:gap-16">
          {/* Gallery */}
          <div>
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-[#e9ebe7]">
              {currentImage ? (
                <Image
                  src={currentImage.url}
                  alt={currentImage.altText || product.name}
                  fill
                  priority
                  className="cursor-zoom-in object-cover"
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  onClick={() => setLightboxOpen(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm text-muted">No image available</div>
              )}

              {discountPercent > 0 && (
                <span className="absolute left-4 top-4 rounded-full bg-sale px-3 py-1.5 text-[11px] uppercase leading-[16.5px] tracking-[0.12em] text-white">
                  Save {discountPercent}%
                </span>
              )}

              {currentImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={showPrevImage}
                    aria-label="Previous image"
                    className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-lg transition-colors hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#4a5565]" />
                  </button>
                  <button
                    type="button"
                    onClick={showNextImage}
                    aria-label="Next image"
                    className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-lg transition-colors hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5 text-[#4a5565]" />
                  </button>
                </>
              )}

              {currentImage && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-4 right-4 flex items-center gap-2 rounded-full bg-white/90 px-4 py-2.5 text-xs text-ink shadow-lg backdrop-blur transition-colors hover:bg-white"
                >
                  <ZoomIn className="h-4 w-4" /> View larger
                </button>
              )}
            </div>

            <div className="mt-3 flex items-center gap-3">
              {currentImages.length > 1 && (
                <div className="scrollbar-hide flex gap-3 overflow-x-auto p-1">
                  {currentImages.map((image, index) => (
                    <button
                      key={image.id}
                      type="button"
                      onClick={() => handleImageChange(index)}
                      aria-label={`Show image ${index + 1}`}
                      aria-current={selectedImageIndex === index}
                      className={cn(
                        'relative h-20 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-[#e9ebe7] transition-opacity',
                        selectedImageIndex === index
                          ? 'shadow-[0_0_0_2px_#fff,0_0_0_4px_#385f58]'
                          : 'opacity-65 hover:opacity-100',
                      )}
                    >
                      <Image src={image.url} alt="" fill className="object-cover" loading="lazy" sizes="64px" />
                    </button>
                  ))}
                </div>
              )}
              {currentImage && (
                <p className="ml-auto hidden items-center gap-2 text-xs text-[#6c746f] sm:flex">
                  <ZoomIn className="h-4 w-4" /> Click to zoom
                </p>
              )}
            </div>
          </div>

          {/* Info column */}
          <div className="divide-y divide-[#dfe1dc]">
            <div className="pb-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-[0.16em] text-moss">{product.category.name}</p>
                  <h1 className="mt-2 text-4xl font-normal leading-[1.08] tracking-[-0.045em] text-ink lg:text-[44px]">
                    {product.name}
                  </h1>
                </div>
                <WishlistButton productId={product.id} className="h-11 w-11 flex-shrink-0 border border-[#d9dcd6] shadow-none" />
              </div>
              {product.shortDescription && <p className="mt-3 text-sm leading-6 text-[#6a716d]">{product.shortDescription}</p>}

              <a href="#reviews" className="mt-4 inline-flex items-center gap-2 text-sm text-ink">
                {stars(product.rating, 'h-5 w-5')}
                <span className="underline underline-offset-2">
                  {product.reviewCount > 0
                    ? `${product.rating.toFixed(1)} · ${product.reviewCount} review${product.reviewCount === 1 ? '' : 's'}`
                    : 'No reviews yet'}
                </span>
              </a>

              <div className="mt-5 flex flex-wrap items-end gap-3">
                <span className="text-3xl leading-9 tracking-[-0.03em] text-ink">{money(unitPrice)} TND</span>
                {discountPercent > 0 && product.comparePrice && (
                  <>
                    <span className="pb-1 text-lg text-subtle line-through">{money(product.comparePrice)} TND</span>
                    <span className="mb-1.5 rounded-full bg-[#f8dddd] px-2.5 py-1 text-xs text-[#9c2833]">Sale</span>
                  </>
                )}
                {isPreOrder && <span className="mb-1.5 rounded-full bg-mist px-2.5 py-1 text-xs text-ink">Pre-order</span>}
              </div>
            </div>

            {/* 01 Colour */}
            <div className="py-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-base font-normal text-ink">
                  <span className="mr-2 text-xs text-[#87908a]">01</span>Choose a color
                </h2>
                <span className="text-sm text-ink">{currentColorVariant?.colorName}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 p-1">
                {product.colorVariants.map((colorVariant, index) => (
                  <button
                    key={colorVariant.id}
                    type="button"
                    onClick={() => handleColorChange(index)}
                    title={colorVariant.colorName}
                    aria-label={colorVariant.colorName}
                    aria-pressed={selectedColorIndex === index}
                    className={cn(
                      'flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-white transition-shadow',
                      selectedColorIndex === index
                        ? 'shadow-[0_0_0_2px_#fff,0_0_0_4px_#385f58]'
                        : 'shadow-[0_0_0_1px_#cfd3cd] hover:shadow-[0_0_0_2px_#9aa39d]',
                    )}
                    style={{ backgroundColor: colorVariant.colorCode }}
                  >
                    {selectedColorIndex === index && (
                      <Check className="h-6 w-6 text-white mix-blend-difference" strokeWidth={2} />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* 02 Size */}
            <div className="py-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-base font-normal text-ink">
                  <span className="mr-2 text-xs text-[#87908a]">02</span>Choose your size
                </h2>
                <Link href="/size-guide" className="flex items-center gap-1.5 text-sm text-pine underline underline-offset-2">
                  <Ruler className="h-4 w-4" /> Size guide
                </Link>
              </div>
              {(currentColorVariant?.sizes.length ?? 0) === 0 ? (
                <p className="mt-4 text-sm text-muted">No sizes are available in this colour yet.</p>
              ) : (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {currentColorVariant.sizes.map(size => {
                    const inStock = isSelectedSizeInStock(size.sizeName)
                    const selected = selectedSize === size.sizeName
                    const fewLeft = inStock && !isPreOrder && size.quantity <= LOW_STOCK_LIMIT
                    return (
                      <button
                        key={size.id}
                        type="button"
                        onClick={() => {
                          if (!inStock) return
                          setSelectedSize(size.sizeName)
                          setQuantity(1)
                          setNotice(null)
                        }}
                        disabled={!inStock}
                        aria-pressed={selected}
                        className={cn(
                          'flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-sm transition-colors',
                          selected
                            ? 'border-ink bg-ink text-white'
                            : inStock
                              ? 'border-[#cfd3cd] bg-white text-ink hover:border-ink'
                              : 'cursor-not-allowed border-[#e3e5e1] bg-stone text-[#a9aea9]',
                        )}
                      >
                        <span className={cn(!inStock && 'line-through')}>{size.sizeName}</span>
                        {!inStock && <span className="mt-0.5 text-[9px] leading-[13px]">Sold out</span>}
                        {fewLeft && (
                          <span className={cn('mt-0.5 text-[9px] leading-[13px]', selected ? 'text-white/80' : 'text-[#a44a42]')}>
                            Only {size.quantity} left
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* 03 Personalization */}
            <div className="py-6">
              <button
                type="button"
                onClick={() => setShowCustomization(!showCustomization)}
                aria-expanded={showCustomization}
                className="flex w-full items-center justify-between gap-4 text-left"
              >
                <span>
                  <span className="flex items-center gap-2 text-base text-ink">
                    <Pencil className="h-4 w-4 text-pine" />
                    <span className="text-xs text-[#87908a]">03</span>
                    Add personalization
                  </span>
                  <span className="mt-1 block pl-6 text-xs text-[#737b76]">
                    {personalizationPrice > 0
                      ? `Added · +${personalizationPrice} TND per piece`
                      : 'Optional · logo +5 TND, embroidered text +7 TND'}
                  </span>
                </span>
                <ChevronDown className={cn('h-4 w-4 flex-shrink-0 text-[#6a7282] transition-transform', showCustomization && 'rotate-180')} />
              </button>

              {showCustomization && (
                <div className="mt-5 space-y-5">
                  {availableLogos.length > 0 && (
                    <div>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <p className="text-ink">Choose a logo</p>
                        <span className="text-moss">+5 TND</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                        {availableLogos.map(logo => (
                          <button
                            key={logo.id}
                            type="button"
                            onClick={() => setSelectedLogoId(selectedLogoId === logo.id ? null : logo.id)}
                            aria-pressed={selectedLogoId === logo.id}
                            title={logo.name}
                            className={cn(
                              'relative aspect-square rounded-xl border bg-white p-2 transition-colors',
                              selectedLogoId === logo.id ? 'border-pine shadow-[0_0_0_1px_#385f58]' : 'border-[#cfd3cd] hover:border-ink',
                            )}
                          >
                            <span className="relative block h-full w-full">
                              <Image src={logo.url} alt={logo.name} fill className="object-contain" sizes="80px" />
                            </span>
                            {selectedLogoId === logo.id && (
                              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-pine">
                                <Check className="h-2.5 w-2.5 text-white" />
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <label htmlFor="personalization-text" className="text-ink">Embroidered text or instructions</label>
                      <span className="text-moss">+7 TND</span>
                    </div>
                    <textarea
                      id="personalization-text"
                      value={customization}
                      onChange={e => setCustomization(e.target.value)}
                      placeholder="e.g. Embroider my name: Dr. Ahmed, on the left chest pocket"
                      rows={3}
                      maxLength={500}
                      className={cn(fieldClass, 'resize-none')}
                    />
                    <div className="mt-1 flex items-center justify-between text-xs text-subtle">
                      <span>{customization.length}/500</span>
                      {customization && (
                        <button type="button" onClick={() => setCustomization('')} className="text-[#a52b35] hover:underline">
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <a
                    href={`https://wa.me/21699126575?text=${encodeURIComponent(`Hello! I'm interested in customizing: ${product.name}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#cfd3cd] bg-white px-4 py-3 text-sm text-ink transition-colors hover:border-ink"
                  >
                    <MessageCircle className="h-4 w-4 text-pine" /> Have your own logo? Chat with us on WhatsApp
                  </a>
                </div>
              )}
            </div>

            {/* Selection, quantity and buy */}
            <div className="py-6">
              {dropLocked && product.dropAt && (
                <div className="mb-4">
                  <DropCountdown dropAt={product.dropAt} />
                </div>
              )}
              {isPreOrder && !dropLocked && (
                <p className="mb-4 rounded-2xl bg-mist px-4 py-3 text-sm text-ink">
                  This product is available for pre-order. We will ship it as soon as it arrives.
                </p>
              )}

              <div className="rounded-2xl bg-[#edf3ef] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-[#64716c]">Your selection</p>
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink">
                  <span
                    className="h-5 w-5 rounded-full border border-black/10"
                    style={{ backgroundColor: currentColorVariant?.colorCode }}
                  />
                  <span>{currentColorVariant?.colorName}</span>
                  <span className="text-base text-[#a4aaa5]">·</span>
                  {selectedSize ? <span>Size {selectedSize}</span> : <span className="text-[#a52b35]">Size needed</span>}
                  {personalizationPrice > 0 && (
                    <>
                      <span className="text-base text-[#a4aaa5]">·</span>
                      <span>Personalized</span>
                    </>
                  )}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <div className="flex h-12 items-center rounded-full border border-[#d1d5cf] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#364153] transition-colors hover:bg-mist disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm text-ink" aria-live="polite">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    disabled={!selectedSize || quantity >= maxQuantity}
                    aria-label="Increase quantity"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-[#364153] transition-colors hover:bg-mist disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {lowStockCount !== null && <span className="text-xs text-[#a44a42]">Only {lowStockCount} available</span>}
              </div>

              <div className="mt-4 hidden lg:block">{buyButton('h-14 px-6 text-base')}</div>

              {notice && (
                <p role="alert" className="mt-3 rounded-xl bg-[#f8dddd] px-4 py-2.5 text-sm text-[#9c2833]">
                  {notice}
                </p>
              )}

              <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[#69716d]">
                <Lock className="h-4 w-4" /> Secure checkout · Easy exchanges
              </p>
            </div>

            <div className="grid gap-3 pt-6 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#e0e2dd] bg-white p-4">
                <Truck className="h-5 w-5 flex-shrink-0 text-pine" />
                <div>
                  <p className="text-sm text-ink">Ships within 48h</p>
                  <p className="mt-1 text-xs leading-5 text-[#737b76]">Fast delivery across Tunisia</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#e0e2dd] bg-white p-4">
                <Check className="h-5 w-5 flex-shrink-0 text-pine" />
                <div>
                  <p className="text-sm text-ink">Easy exchanges</p>
                  <p className="mt-1 text-xs leading-5 text-[#737b76]">We&apos;ll help you find the fit</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Description + specs */}
        <section className="mt-16 grid gap-10 border-t border-[#dfe1dc] pt-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-moss">The details</p>
            <h2 className="mt-3 text-3xl font-normal leading-10 tracking-[-0.04em] text-ink lg:text-4xl">
              Comfort that works as hard as you do.
            </h2>
            {product.description && (
              <p className="mt-5 max-w-xl whitespace-pre-line text-sm leading-7 text-[#656d69]">{product.description}</p>
            )}
          </div>
          <dl className="grid h-fit grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[#dfe1dc]">
            {[
              ['Fabric', product.fabricType],
              ['Pockets', product.pocketCount ? `${product.pocketCount} practical pocket${product.pocketCount === 1 ? '' : 's'}` : null],
              ['Fit', product.gender ? `${product.gender.charAt(0).toUpperCase()}${product.gender.slice(1)} fit` : null],
              ['Product code', product.sku],
            ].map(([term, value]) => (
              <div key={term} className="bg-white p-5">
                <dt className="text-xs uppercase tracking-[0.1em] text-subtle">{term}</dt>
                <dd className="mt-2 text-sm text-ink">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Reviews */}
        <section id="reviews" className="mt-16 grid scroll-mt-40 gap-8 border-t border-[#dfe1dc] pt-12 lg:grid-cols-[280px_1fr]">
          <div>
            <p className="text-5xl leading-none tracking-[-0.05em] text-ink">{product.rating.toFixed(1)}</p>
            <div className="mt-3">{stars(product.rating, 'h-4 w-4', 'gap-1')}</div>
            <p className="mt-2 text-sm text-[#737b76]">
              {product.reviewCount > 0
                ? `Based on ${product.reviewCount} review${product.reviewCount === 1 ? '' : 's'}`
                : 'No reviews yet'}
            </p>
          </div>

          <div className="space-y-4">
            {!user ? (
              <div className="flex flex-col items-start gap-3 rounded-2xl border border-[#e0e2dd] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#5f6762]">Bought this? Sign in to share how it fits and feels.</p>
                <Link href="/login" className="rounded-full bg-ink px-6 py-2.5 text-sm text-white hover:bg-char">
                  Sign in to review
                </Link>
              </div>
            ) : myReview ? (
              <div className="rounded-2xl border border-[#cae1d6] bg-[#edf7f2] p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.14em] text-moss">Your review</p>
                    <div className="mt-2">{stars(myReview.rating, 'h-4 w-4')}</div>
                    {myReview.title && <p className="mt-3 text-base text-ink">{myReview.title}</p>}
                    {myReview.comment && <p className="mt-2 text-sm leading-6 text-[#5f6762]">{myReview.comment}</p>}
                  </div>
                  {confirmDeleteId === myReview.id ? (
                    <div className="flex flex-shrink-0 items-center gap-2 text-xs">
                      <button type="button" onClick={() => handleDeleteReview(myReview.id)} className="rounded-full bg-[#9c2833] px-3 py-1.5 text-white">
                        Delete
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1.5 text-ink underline">
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(myReview.id)}
                      disabled={deletingReviewId === myReview.id}
                      aria-label="Delete your review"
                      className="flex-shrink-0 p-2 text-[#a52b35] hover:opacity-70"
                    >
                      {deletingReviewId === myReview.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              </div>
            ) : reviewSuccess ? (
              <p role="status" className="flex items-center gap-2 rounded-2xl border border-[#cae1d6] bg-[#edf7f2] p-6 text-sm text-ink">
                <Check className="h-5 w-5 text-pine" /> Review submitted. Thank you!
              </p>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4 rounded-2xl border border-[#e0e2dd] bg-white p-6">
                <h3 className="text-lg font-normal text-ink">Write a review</h3>
                <div>
                  <p className="mb-2 text-sm text-[#39423e]">Your rating</p>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} star${star === 1 ? '' : 's'}`}
                        aria-pressed={reviewRating === star}
                        className="p-0.5"
                      >
                        <Star
                          className={cn(
                            'h-7 w-7 transition-colors',
                            star <= (hoverRating || reviewRating) ? 'fill-[#fdc700] text-[#fdc700]' : 'fill-[#e5e7eb] text-[#e5e7eb]',
                          )}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-sm text-muted">
                      {['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][hoverRating || reviewRating]}
                    </span>
                  </div>
                </div>
                <div>
                  <label htmlFor="review-title" className="mb-2 block text-sm text-[#39423e]">Title (optional)</label>
                  <input
                    id="review-title"
                    type="text"
                    value={reviewTitle}
                    onChange={e => setReviewTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Summarize your experience"
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label htmlFor="review-comment" className="mb-2 block text-sm text-[#39423e]">Comment (optional)</label>
                  <textarea
                    id="review-comment"
                    value={reviewComment}
                    onChange={e => setReviewComment(e.target.value)}
                    rows={4}
                    maxLength={1000}
                    placeholder="Share how it fits, feels and holds up"
                    className={cn(fieldClass, 'resize-none')}
                  />
                  <p className="mt-1 text-right text-xs text-subtle">{reviewComment.length}/1000</p>
                </div>
                {reviewError && (
                  <p role="alert" className="rounded-xl bg-[#f8dddd] px-4 py-2.5 text-sm text-[#9c2833]">{reviewError}</p>
                )}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm text-white hover:bg-char disabled:opacity-50"
                >
                  {submittingReview && <Loader2 className="h-4 w-4 animate-spin" />} Submit review
                </button>
              </form>
            )}

            {product.reviews.slice(0, visibleReviews).map(review => (
              <article key={review.id} className="rounded-2xl border border-[#e0e2dd] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-base text-ink">{review.user.name}</p>
                    <div className="mt-1">{stars(review.rating, 'h-4 w-4')}</div>
                  </div>
                  <p className="text-xs text-subtle">
                    {review.isVerified ? 'Verified purchase · ' : ''}
                    {new Date(review.createdAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                {review.title && <p className="mt-5 text-sm text-ink">{review.title}</p>}
                {review.comment && <p className={cn('text-sm leading-6 text-[#5f6762]', review.title ? 'mt-2' : 'mt-5')}>{review.comment}</p>}
              </article>
            ))}

            {product.reviews.length > visibleReviews && (
              <button
                type="button"
                onClick={() => setVisibleReviews(v => v + 5)}
                className="w-full rounded-full border border-[#cfd3cd] bg-white py-3 text-sm text-ink hover:border-ink"
              >
                Show more reviews ({product.reviews.length - visibleReviews} remaining)
              </button>
            )}
          </div>
        </section>

        {product.category?.slug && (
          <SuggestedProducts categorySlug={product.category.slug} currentProductId={product.id} />
        )}
      </div>

      {/* Sticky buy bar on phones */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dce0da] bg-white/95 p-3 shadow-[0_-8px_25px_rgba(31,41,39,0.1)] backdrop-blur lg:hidden">
        {buyButton('h-12 px-5 text-sm')}
      </div>

      {/* Larger image */}
      {lightboxOpen && currentImage && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} image`}
          onClick={() => setLightboxOpen(false)}
        >
          <button type="button" aria-label="Close" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20">
            <X className="h-6 w-6" />
          </button>
          <div className="relative h-full w-full max-w-4xl" onClick={e => e.stopPropagation()}>
            <Image src={currentImage.url} alt={currentImage.altText || product.name} fill className="object-contain" sizes="100vw" />
            {currentImages.length > 1 && (
              <>
                <button type="button" onClick={showPrevImage} aria-label="Previous image" className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90">
                  <ChevronLeft className="h-5 w-5 text-ink" />
                </button>
                <button type="button" onClick={showNextImage} aria-label="Next image" className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90">
                  <ChevronRight className="h-5 w-5 text-ink" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
