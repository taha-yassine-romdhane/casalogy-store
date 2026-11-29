"use client"

import { useState, useEffect } from 'react'
import { DropCountdown, useDropCountdown } from '@/components/product/drop-countdown'
import { isDropPending, LOW_STOCK_LIMIT, MAX_ORDER_QTY } from '@/lib/availability'
import { useParams } from 'next/navigation'
import {
  Star,
  Heart,
  ShoppingCart,
  Plus,
  Minus,
  Truck,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Check,
  Pencil,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Trash2
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useCart } from '@/contexts/cart-context'
import { useAuth } from '@/contexts/auth-context'
import { trackViewContent } from '@/lib/facebook-pixel'
import { SuggestedProducts } from '@/components/product/suggested-products'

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
  }

  const handleImageChange = (imageIndex: number) => {
    setSelectedImageIndex(imageIndex)
  }

  const handleAddToCart = async () => {
    if (!product || dropLocked) return
    if (!selectedSize) {
      alert('Please select a size')
      return
    }

    const selectedColorVariant = product.colorVariants[selectedColorIndex]
    const selectedSizeVariant = selectedColorVariant.sizes.find(s => s.sizeName === selectedSize)

    if (!selectedSizeVariant) {
      alert('Selected size is not available')
      return
    }

    if (!isPreOrder && selectedSizeVariant.quantity < quantity) {
      alert('Not enough stock available')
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
        image: mainImage,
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
      
      // Success feedback - the cart dropdown will open automatically
    } catch (error) {
      console.error('Error adding to cart:', error)
      alert('Error adding product to cart. Please try again.')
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
    if (!confirm('Delete your review?')) return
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
      <div className="min-h-screen bg-gray-50 flex justify-center items-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">Loading product...</span>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 flex justify-center items-center">
        <div className="text-center">
          <div className="text-red-600 mb-4">{error || 'Product not found'}</div>
          <button 
            onClick={() => window.history.back()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    )
  }

  const currentColorVariant = product.colorVariants[selectedColorIndex]
  // Sold out: no size of any colour can be bought (pre-orders never sell out)
  const soldOut = !isPreOrder && !product.colorVariants.some(cv => cv.sizes.some(sz => sz.isActive && sz.quantity > 0))
  const currentImages = currentColorVariant?.images || []
  const currentImage = currentImages[selectedImageIndex]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-[1920px] mx-auto px-4 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="text-sm text-gray-600 mb-8">
          <span>Home</span>
          <span className="mx-2">/</span>
          <span>{product.category.name}</span>
          <span className="mx-2">/</span>
          <span className="text-gray-900">{product.name}</span>
        </nav>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Product Images */}
          <div className="space-y-4">
            {/* Main Image */}
            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden relative">
              {currentImage ? (
                <Image
                  src={currentImage.url}
                  alt={currentImage.altText || product.name}
                  fill
                  className="object-cover"
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="text-gray-400">No image available</span>
                </div>
              )}
              
              {/* Image Navigation */}
              {currentImages.length > 1 && (
                <>
                  <button 
                    onClick={() => handleImageChange(selectedImageIndex > 0 ? selectedImageIndex - 1 : currentImages.length - 1)}
                    className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-white rounded-full shadow-lg hover:bg-gray-50 transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                  <button 
                    onClick={() => handleImageChange(selectedImageIndex < currentImages.length - 1 ? selectedImageIndex + 1 : 0)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-white rounded-full shadow-lg hover:bg-gray-50 transition-colors"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Images */}
            {currentImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {currentImages.map((image, index) => (
                  <button
                    key={image.id}
                    onClick={() => handleImageChange(index)}
                    className={`relative flex-shrink-0 w-20 h-20 bg-gray-100 rounded-lg overflow-hidden border-2 transition-colors ${
                      selectedImageIndex === index ? 'border-blue-600' : 'border-transparent hover:border-gray-300'
                    }`}
                  >
                    <Image
                      src={image.url}
                      alt={image.altText || product.name}
                      fill
                      className="object-cover"
                      loading="lazy"
                      sizes="80px"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            {/* Basic Info */}
            <div>
              <h1 className="text-3xl font-bold text-[#282828] mb-2">{product.name}</h1>
              <p className="text-gray-600 mb-4">{product.shortDescription}</p>
              
              {/* Rating */}
              <div className="flex items-center gap-2 mb-4">
                <div className="flex items-center">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={`w-5 h-5 ${i < Math.floor(product.rating) ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} 
                    />
                  ))}
                </div>
                <span className="text-sm text-gray-600">
                  {product.rating} ({product.reviewCount} reviews)
                </span>
              </div>

              {/* Price */}
              <div className="mb-6">
                <span className="text-3xl font-bold text-[#282828]">{getSelectedVariantPrice()} TND</span>
                {product.comparePrice && (
                  <span className="text-xl text-gray-500 line-through ml-3">{product.comparePrice} TND</span>
                )}
                {product.isOnSale && (
                  <span className="ml-3 bg-red-100 text-red-800 text-sm font-medium px-2 py-1 rounded-full">
                    Sale
                  </span>
                )}
              </div>
            </div>

            {/* Color Selection */}
            <div>
              <h3 className="font-semibold text-[#282828] mb-3">
                Color: {currentColorVariant?.colorName}
              </h3>
              <div className="flex flex-wrap gap-2 sm:gap-3">
                {product.colorVariants.map((colorVariant, index) => (
                  <button
                    key={colorVariant.id}
                    onClick={() => handleColorChange(index)}
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 transition-colors flex-shrink-0 ${
                      selectedColorIndex === index ? 'border-blue-600 ring-2 ring-blue-200' : 'border-gray-300 hover:border-gray-400'
                    }`}
                    style={{ backgroundColor: colorVariant.colorCode }}
                    title={colorVariant.colorName}
                  >
                    {selectedColorIndex === index && (
                      <Check className="w-5 h-5 sm:w-6 sm:h-6 text-white mx-auto" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selection */}
            <div>
              <h3 className="font-semibold text-[#282828] mb-3">Size</h3>
              <div className="grid grid-cols-4 gap-2">
                {currentColorVariant?.sizes.map((size) => {
                  const inStock = isSelectedSizeInStock(size.sizeName)
                  return (
                    <button
                      key={size.id}
                      onClick={() => inStock && setSelectedSize(size.sizeName)}
                      disabled={!inStock}
                      className={`p-3 border rounded-lg text-sm font-medium transition-colors ${
                        selectedSize === size.sizeName
                          ? 'border-blue-600 bg-blue-50 text-blue-600'
                          : inStock
                            ? 'border-gray-300 hover:border-gray-400 text-gray-900'
                            : 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      {size.sizeName}
                      {!inStock && (
                        <div className="text-xs mt-1">Out of Stock</div>
                      )}
                      {inStock && !isPreOrder && size.quantity <= LOW_STOCK_LIMIT && (
                        <div className="text-xs mt-1 text-orange-600">Only {size.quantity} left</div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Quantity */}
            <div>
              <h3 className="font-semibold text-[#282828] mb-3">Quantity</h3>
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-gray-300 rounded-lg">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2 hover:bg-gray-50 transition-colors"
                  >
                    <Minus className="w-4 h-4 text-gray-700" />
                  </button>
                  <span className="px-4 py-2 font-medium text-gray-900">{quantity}</span>
                  <button
                    onClick={() => setQuantity(Math.min(getMaxQuantity(), quantity + 1))}
                    className="p-2 hover:bg-gray-50 transition-colors"
                  >
                    <Plus className="w-4 h-4 text-gray-700" />
                  </button>
                </div>
                {getLowStockCount() !== null && (
                  <span className="text-sm font-medium text-orange-600">
                    Only {getLowStockCount()} left in stock
                  </span>
                )}
              </div>
            </div>

            {/* Customization */}
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <button
                onClick={() => setShowCustomization(!showCustomization)}
                className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-blue-600" />
                  <span className="font-medium text-[#282828]">Add Personalization</span>
                  {(selectedLogoId || customization) && (
                    <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-600 rounded-full">
                      +{((selectedLogoId ? 5 : 0) + (customization.trim() ? 7 : 0)).toFixed(2)} TND
                    </span>
                  )}
                </div>
                {showCustomization ? (
                  <ChevronUp className="w-5 h-5 text-gray-500" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-500" />
                )}
              </button>

              {showCustomization && (
                <div className="p-4 bg-white border-t border-gray-200 space-y-4">
                  {/* Admin-uploaded logos */}
                  {availableLogos.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-gray-700">Choose a logo to add:</p>
                        <span className="text-sm font-semibold text-blue-600">+5.00 TND</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {availableLogos.map(logo => (
                          <button
                            key={logo.id}
                            type="button"
                            onClick={() => setSelectedLogoId(selectedLogoId === logo.id ? null : logo.id)}
                            className={`relative aspect-square rounded-lg border-2 p-2 transition-all ${
                              selectedLogoId === logo.id
                                ? 'border-blue-600 bg-blue-50'
                                : 'border-gray-200 bg-gray-50 hover:border-gray-400'
                            }`}
                            title={logo.name}
                          >
                            <div className="relative w-full h-full">
                              <Image src={logo.url} alt={logo.name} fill className="object-contain" />
                            </div>
                            {selectedLogoId === logo.id && (
                              <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-blue-600 rounded-full flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 text-white" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                      {selectedLogoId && (
                        <p className="text-xs text-blue-600 mt-1">
                          Logo selected: {availableLogos.find(l => l.id === selectedLogoId)?.name}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Free text note */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-gray-700">Personalisation text (optional):</p>
                      <span className="text-sm font-semibold text-blue-600">+7.00 TND</span>
                    </div>
                    <textarea
                      value={customization}
                      onChange={(e) => setCustomization(e.target.value)}
                      placeholder="e.g. 'Place logo on left chest pocket', 'Embroider my name: Dr. Ahmed'"
                      rows={3}
                      maxLength={500}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none text-sm"
                    />
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-gray-400">{customization.length}/500</p>
                      {customization && (
                        <button onClick={() => setCustomization('')} className="text-xs text-red-500 hover:text-red-700">
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* WhatsApp CTA */}
                  <div className="border-t border-gray-100 pt-3">
                    <p className="text-xs text-gray-500 mb-2">
                      Have your own logo or need something specific? Contact us directly on WhatsApp:
                    </p>
                    <a
                      href={`https://wa.me/21699126575?text=${encodeURIComponent(`Hello! I'm interested in customizing: ${product?.name}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors text-sm font-medium"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Chat on WhatsApp for Custom Logo
                    </a>
                  </div>

                  <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded">
                    Note: Customized orders may have additional processing time. Our team will contact you to confirm details.
                  </p>
                </div>
              )}
            </div>

            {/* Drop countdown: visible, but not orderable until it ends */}
            {dropLocked && product.dropAt && <DropCountdown dropAt={product.dropAt} />}

            {isPreOrder && !dropLocked && (
              <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
                This product is available for pre-order. We will ship it as soon as it arrives.
              </p>
            )}

            {/* Add to Cart */}
            <div className="flex gap-4">
              <button
                onClick={handleAddToCart}
                disabled={!selectedSize || isAddingToCart || dropLocked || soldOut}
                className="flex-1 bg-[#282828] text-white px-6 py-3 rounded-lg hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isAddingToCart ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ShoppingCart className="w-5 h-5" />
                )}
                {dropLocked ? 'Available soon' : soldOut ? 'Sold out' : isPreOrder ? 'Pre-order' : 'Add to Cart'}
              </button>
              <button className="p-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                <Heart className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            {/* Product Features */}
            <div className="border-t pt-6">
              <div className="grid gap-4">
                <div className="flex items-center gap-3">
                  <Truck className="w-5 h-5 text-green-600" />
                  <span className="text-sm text-gray-700">Estimated shipping time is 48h</span>
                </div>
              </div>
            </div>

            {/* Product Details */}
            {(product.fabricType || product.pocketCount || product.gender) && (
              <div className="border-t pt-6">
                <h3 className="font-semibold text-[#282828] mb-3">Product Details</h3>
                <div className="space-y-2 text-sm text-gray-700">
                  {product.fabricType && (
                    <div><strong>Fabric:</strong> {product.fabricType}</div>
                  )}
                  {product.pocketCount && (
                    <div><strong>Pockets:</strong> {product.pocketCount}</div>
                  )}
                  {product.gender && (
                    <div><strong>Fit:</strong> {product.gender}</div>
                  )}
                  <div><strong>SKU:</strong> {product.sku}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Description */}
        {product.description && (
          <div className="mt-16 max-w-4xl">
            <h2 className="text-2xl font-bold text-[#282828] mb-6">Description</h2>
            <div className="prose max-w-none text-gray-700">
              <p>{product.description}</p>
            </div>
          </div>
        )}

        {/* Reviews */}
        <div className="mt-16 max-w-4xl">
          {/* Header with rating summary */}
          <div className="flex items-center gap-6 mb-8">
            <div className="text-center">
              <div className="text-5xl font-bold text-[#282828]">{product.rating.toFixed(1)}</div>
              <div className="flex items-center justify-center mt-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={`w-4 h-4 ${i < Math.round(product.rating) ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} />
                ))}
              </div>
              <div className="text-sm text-gray-500 mt-1">{product.reviewCount} review{product.reviewCount !== 1 ? 's' : ''}</div>
            </div>
          </div>

          {/* Write a review */}
          {(() => {
            const myReview = user ? product.reviews.find(r => r.user.name === `${user.firstName} ${user.lastName}`) : null
            if (!user) {
              return (
                <div className="mb-8 p-6 bg-gray-50 rounded-xl border border-gray-200 text-center">
                  <p className="text-gray-600 mb-3">Sign in to leave a review</p>
                  <Link href="/login" className="inline-block px-6 py-2 bg-[#282828] text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium">
                    Sign In
                  </Link>
                </div>
              )
            }
            if (myReview) {
              return (
                <div className="mb-8 p-5 bg-blue-50 border border-blue-200 rounded-xl">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-blue-800 mb-1">Your review</p>
                      <div className="flex items-center gap-1 mb-1">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className={`w-4 h-4 ${i < myReview.rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} />
                        ))}
                      </div>
                      {myReview.title && <p className="font-medium text-gray-900 text-sm">{myReview.title}</p>}
                      {myReview.comment && <p className="text-gray-700 text-sm mt-1">{myReview.comment}</p>}
                    </div>
                    <button
                      onClick={() => handleDeleteReview(myReview.id)}
                      disabled={deletingReviewId === myReview.id}
                      className="p-2 text-red-400 hover:text-red-600 transition-colors"
                      title="Delete review"
                    >
                      {deletingReviewId === myReview.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )
            }
            return (
              <div className="mb-8 p-6 bg-white border border-gray-200 rounded-xl">
                <h3 className="text-lg font-semibold text-[#282828] mb-4">Write a Review</h3>
                {reviewSuccess ? (
                  <div className="text-center py-4">
                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Check className="w-6 h-6 text-green-600" />
                    </div>
                    <p className="text-green-700 font-medium">Review submitted! Thank you.</p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-4">
                    {/* Star picker */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Rating *</label>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setReviewRating(star)}
                            className="p-0.5"
                          >
                            <Star className={`w-7 h-7 transition-colors ${
                              star <= (hoverRating || reviewRating) ? 'text-yellow-400 fill-current' : 'text-gray-300'
                            }`} />
                          </button>
                        ))}
                        <span className="ml-2 text-sm text-gray-500">
                          {['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][hoverRating || reviewRating]}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Title (optional)</label>
                      <input
                        type="text"
                        value={reviewTitle}
                        onChange={e => setReviewTitle(e.target.value)}
                        maxLength={120}
                        placeholder="Summarize your experience"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#282828] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Comment (optional)</label>
                      <textarea
                        value={reviewComment}
                        onChange={e => setReviewComment(e.target.value)}
                        rows={4}
                        maxLength={1000}
                        placeholder="Share your experience with this product..."
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#282828] text-sm resize-none"
                      />
                      <p className="text-xs text-gray-400 mt-1 text-right">{reviewComment.length}/1000</p>
                    </div>

                    {reviewError && (
                      <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{reviewError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="flex items-center px-6 py-2.5 bg-[#282828] text-white rounded-lg hover:bg-gray-800 transition-colors font-medium text-sm disabled:opacity-50"
                    >
                      {submittingReview ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Star className="w-4 h-4 mr-2" />}
                      Submit Review
                    </button>
                  </form>
                )}
              </div>
            )
          })()}

          {/* Reviews list */}
          {product.reviews.length > 0 && (
            <>
              <h3 className="text-lg font-semibold text-[#282828] mb-4">
                Customer Reviews
              </h3>
              <div className="space-y-6">
                {product.reviews.slice(0, visibleReviews).map((review) => (
                  <div key={review.id} className="border-b border-gray-100 pb-6">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} />
                          ))}
                        </div>
                        <span className="font-medium text-gray-900 text-sm">{review.user.name}</span>
                        {review.isVerified && (
                          <span className="bg-green-100 text-green-700 text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Check className="w-3 h-3" /> Verified
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-gray-400">{new Date(review.createdAt).toLocaleDateString()}</span>
                    </div>
                    {review.title && <h4 className="font-semibold text-gray-900 mb-1 text-sm">{review.title}</h4>}
                    {review.comment && <p className="text-gray-600 text-sm leading-relaxed">{review.comment}</p>}
                  </div>
                ))}
              </div>
              {product.reviews.length > visibleReviews && (
                <button
                  onClick={() => setVisibleReviews(v => v + 5)}
                  className="mt-6 w-full py-3 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Show more reviews ({product.reviews.length - visibleReviews} remaining)
                </button>
              )}
            </>
          )}

          {product.reviews.length === 0 && (
            <div className="text-center py-10 text-gray-400">
              <Star className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-base">No reviews yet. Be the first to review this product!</p>
            </div>
          )}
        </div>

        {/* Suggested products */}
        {product.category?.slug && (
          <SuggestedProducts
            categorySlug={product.category.slug}
            currentProductId={product.id}
          />
        )}
      </div>
    </div>
  )
}