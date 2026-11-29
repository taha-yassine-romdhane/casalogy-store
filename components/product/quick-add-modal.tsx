"use client"

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  X, ShoppingCart, Plus, Minus, Check, Loader2,
  Pencil, ChevronDown, ChevronUp, Package, MessageCircle
} from 'lucide-react'
import { useCart } from '@/contexts/cart-context'
import { DropCountdownText, useDropCountdown } from '@/components/product/drop-countdown'
import { isDropPending, LOW_STOCK_LIMIT, MAX_ORDER_QTY } from '@/lib/availability'

// ─── Types ────────────────────────────────────────────────────────────────────

interface SizeVariant {
  id: string
  sizeName: string
  sizeLabel: string
  price: number
  quantity: number
  isActive: boolean
}

interface ColorVariant {
  id: string
  colorName: string
  colorCode: string
  images: Array<{ id: string; url: string; isMain: boolean }>
  sizes: SizeVariant[]
  totalStock: number
}

interface FullProduct {
  id: string
  name: string
  slug: string
  price: number
  comparePrice?: number
  dropAt?: string | null
  isPreOrder?: boolean
  colorVariants: ColorVariant[]
}

interface Logo {
  id: string
  name: string
  url: string
}

interface QuickAddModalProps {
  productSlug: string
  productName: string
  productImage: string | null
  onClose: () => void
}

// ─── Component ────────────────────────────────────────────────────────────────

export function QuickAddModal({
  productSlug,
  productName,
  productImage,
  onClose,
}: QuickAddModalProps) {
  const { addItem } = useCart()

  const [product, setProduct] = useState<FullProduct | null>(null)
  const [logos, setLogos] = useState<Logo[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedColorIdx, setSelectedColorIdx] = useState(0)
  const [selectedSize, setSelectedSize] = useState('')
  const [quantity, setQuantity] = useState(1)

  const [showPersonalisation, setShowPersonalisation] = useState(false)
  const [selectedLogoId, setSelectedLogoId] = useState<string | null>(null)
  const [personalisationText, setPersonalisationText] = useState('')

  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  const overlayRef = useRef<HTMLDivElement>(null)

  // Fetch product + logos on mount
  useEffect(() => {
    Promise.all([
      fetch(`/api/products/${productSlug}`).then(r => r.json()),
      fetch('/api/logos').then(r => r.json()),
    ]).then(([productData, logoData]) => {
      if (productData.product) setProduct(productData.product)
      setLogos(logoData.logos ?? [])
    }).catch(console.error)
      .finally(() => setLoading(false))
  }, [productSlug])

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // ESC key to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // ── Derived values ──────────────────────────────────────────────────────────

  const colorVariant = product?.colorVariants[selectedColorIdx]
  const selectedSizeVariant = colorVariant?.sizes.find(s => s.sizeName === selectedSize)
  // Ticks every second while a drop is pending, so the popup unlocks on time
  useDropCountdown(product?.dropAt)
  const dropLocked = isDropPending(product?.dropAt)
  const isPreOrder = !!product?.isPreOrder
  const maxQty = isPreOrder ? MAX_ORDER_QTY : Math.min(selectedSizeVariant?.quantity ?? 1, MAX_ORDER_QTY)

  const mainImage =
    colorVariant?.images.find(i => i.isMain)?.url ??
    colorVariant?.images[0]?.url ??
    productImage

  const basePrice = selectedSizeVariant?.price ?? product?.price ?? 0
  const logoPrice = selectedLogoId ? 5 : 0
  const textPrice = personalisationText.trim() ? 7 : 0
  const customizationPrice = logoPrice + textPrice || undefined
  const unitTotal = basePrice + (customizationPrice ?? 0)
  const grandTotal = unitTotal * quantity

  const customizationString = [
    selectedLogoId ? `Logo: ${logos.find(l => l.id === selectedLogoId)?.name}` : '',
    personalisationText.trim(),
  ].filter(Boolean).join(' | ') || undefined

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleColorChange = (idx: number) => {
    setSelectedColorIdx(idx)
    setSelectedSize('')
    setQuantity(1)
  }

  const handleSizeSelect = (sizeName: string, qty: number) => {
    if (qty === 0 && !isPreOrder) return
    setSelectedSize(sizeName)
    setQuantity(1)
  }

  const handleAddToCart = async () => {
    if (!product || !selectedSize || !colorVariant || dropLocked) return
    setAdding(true)
    try {
      await addItem({
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        price: basePrice,
        color: colorVariant.colorName,
        size: selectedSize,
        quantity,
        image: mainImage ?? undefined,
        maxQuantity: maxQty,
        isPreOrder: isPreOrder || undefined,
        customization: customizationString,
        customizationPrice,
      })
      setAdded(true)
      setTimeout(() => {
        setAdded(false)
        onClose()
      }, 1200)
    } catch (err) {
      console.error('Add to cart error', err)
    } finally {
      setAdding(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    /* Backdrop */
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
    >
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      {/* Sheet / Modal */}
      <div className="
        relative bg-white w-full z-10
        sm:max-w-2xl sm:rounded-2xl sm:shadow-2xl
        rounded-t-3xl shadow-2xl
        max-h-[92vh] overflow-y-auto
        animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:fade-in duration-300
      ">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between z-10 rounded-t-3xl sm:rounded-t-2xl">
          <h2 className="font-bold text-[#282828] text-base line-clamp-1 pr-4">{productName}</h2>
          <button
            onClick={onClose}
            className="flex-shrink-0 p-2 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {loading ? (
          /* Loading state */
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#282828]" />
            <p className="text-sm text-gray-500">Loading product…</p>
          </div>
        ) : !product ? (
          <div className="py-16 text-center text-gray-500">Product not found.</div>
        ) : (
          <div className="p-5 space-y-5">
            {/* Top section: image + core info */}
            <div className="flex gap-4">
              {/* Image */}
              <Link href={`/products/${product.slug}`} onClick={onClose} className="flex-shrink-0">
                <div className="w-24 h-32 sm:w-32 sm:h-44 rounded-xl overflow-hidden bg-gray-100 relative">
                  {mainImage ? (
                    <Image src={mainImage} alt={product.name} fill className="object-cover" sizes="128px" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-8 h-8 text-gray-300" />
                    </div>
                  )}
                </div>
              </Link>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <Link href={`/products/${product.slug}`} onClick={onClose}>
                  <h3 className="font-semibold text-[#282828] text-sm sm:text-base line-clamp-2 hover:underline">
                    {product.name}
                  </h3>
                </Link>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="font-bold text-lg text-[#282828]">{basePrice.toFixed(2)} TND</span>
                  {product.comparePrice && product.comparePrice > product.price && (
                    <span className="text-sm text-gray-400 line-through">{product.comparePrice.toFixed(2)} TND</span>
                  )}
                </div>

                {/* Color selector */}
                <div className="mt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                    Colour — <span className="text-[#282828] normal-case font-medium">{colorVariant?.colorName}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.colorVariants.map((cv, idx) => (
                      <button
                        key={cv.id}
                        onClick={() => handleColorChange(idx)}
                        title={cv.colorName}
                        className={`w-7 h-7 rounded-full border-2 transition-all ${
                          idx === selectedColorIdx
                            ? 'border-[#282828] scale-110 shadow-md'
                            : 'border-gray-300 hover:border-gray-500'
                        } ${cv.totalStock === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
                        style={{ backgroundColor: cv.colorCode }}
                        disabled={cv.totalStock === 0}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Size selector */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Size {selectedSize && <span className="text-[#282828] normal-case font-medium">— {selectedSize}</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                {(colorVariant?.sizes ?? []).map((sv) => {
                  const outOfStock = !isPreOrder && sv.quantity === 0
                  const isSelected = selectedSize === sv.sizeName
                  return (
                    <button
                      key={sv.id}
                      onClick={() => handleSizeSelect(sv.sizeName, sv.quantity)}
                      disabled={outOfStock}
                      className={`
                        relative px-3 py-1.5 rounded-lg text-sm font-medium border transition-all
                        ${isSelected
                          ? 'bg-[#282828] text-white border-[#282828]'
                          : outOfStock
                          ? 'border-gray-200 text-gray-300 cursor-not-allowed line-through'
                          : 'border-gray-300 text-gray-700 hover:border-[#282828] hover:bg-gray-50'}
                      `}
                    >
                      {sv.sizeName}
                      {!outOfStock && !isPreOrder && sv.quantity <= LOW_STOCK_LIMIT && (
                        <span className="absolute -top-1.5 -right-1.5 text-[9px] bg-orange-500 text-white rounded-full px-1 leading-tight">
                          {sv.quantity} left
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {(colorVariant?.sizes ?? []).length === 0 && (
                <p className="text-sm text-gray-400">No sizes available for this colour.</p>
              )}
            </div>

            {/* Quantity */}
            {selectedSize && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Quantity</p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-9 h-9 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50 transition-colors disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-semibold text-[#282828]">{quantity}</span>
                  <button
                    onClick={() => setQuantity(q => Math.min(maxQty, q + 1))}
                    disabled={quantity >= maxQty}
                    className="w-9 h-9 rounded-lg border border-gray-300 flex items-center justify-center hover:bg-gray-50 transition-colors disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-gray-400">{maxQty} in stock</span>
                </div>
              </div>
            )}

            {/* Personalisation accordion */}
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setShowPersonalisation(v => !v)}
                className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
              >
                <div className="flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-blue-600" />
                  <span className="font-medium text-[#282828] text-sm">Add Personalisation</span>
                  {(selectedLogoId || personalisationText.trim()) && (
                    <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-600 rounded-full">
                      +{(logoPrice + textPrice).toFixed(2)} TND
                    </span>
                  )}
                </div>
                {showPersonalisation
                  ? <ChevronUp className="w-4 h-4 text-gray-500" />
                  : <ChevronDown className="w-4 h-4 text-gray-500" />}
              </button>

              {showPersonalisation && (
                <div className="p-4 space-y-4 border-t border-gray-100 bg-white">
                  {/* Logo picker */}
                  {logos.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-gray-700">Choose a logo:</p>
                        <span className="text-xs font-semibold text-blue-600">+5.00 TND</span>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                        {logos.map(logo => (
                          <button
                            key={logo.id}
                            type="button"
                            onClick={() => setSelectedLogoId(selectedLogoId === logo.id ? null : logo.id)}
                            title={logo.name}
                            className={`relative aspect-square rounded-lg border-2 p-1.5 transition-all ${
                              selectedLogoId === logo.id
                                ? 'border-blue-600 bg-blue-50'
                                : 'border-gray-200 bg-gray-50 hover:border-gray-400'
                            }`}
                          >
                            <div className="relative w-full h-full">
                              <Image src={logo.url} alt={logo.name} fill className="object-contain" />
                            </div>
                            {selectedLogoId === logo.id && (
                              <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-blue-600 rounded-full flex items-center justify-center">
                                <Check className="w-2 h-2 text-white" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Text personalisation */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-medium text-gray-700">Personalisation text:</p>
                      <span className="text-xs font-semibold text-blue-600">+7.00 TND</span>
                    </div>
                    <textarea
                      value={personalisationText}
                      onChange={e => setPersonalisationText(e.target.value)}
                      placeholder="e.g. 'Embroider my name: Dr. Ahmed', 'Place logo on left chest'"
                      rows={2}
                      maxLength={500}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                    <div className="flex justify-between mt-0.5">
                      <p className="text-xs text-gray-400">{personalisationText.length}/500</p>
                      {personalisationText && (
                        <button onClick={() => setPersonalisationText('')} className="text-xs text-red-500 hover:text-red-700">
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* WhatsApp for custom logo */}
                  <a
                    href={`https://wa.me/21699126575?text=${encodeURIComponent(`Hello! I'm interested in customizing: ${product.name}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors text-sm font-medium"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat on WhatsApp for Custom Logo
                  </a>

                  <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg">
                    Note: Personalised orders may have additional processing time. Our team will confirm details with you.
                  </p>
                </div>
              )}
            </div>

            {/* Price breakdown */}
            {selectedSize && (customizationPrice ?? 0) > 0 && (
              <div className="bg-gray-50 rounded-xl p-3 text-sm space-y-1">
                <div className="flex justify-between text-gray-600">
                  <span>Product × {quantity}</span>
                  <span>{(basePrice * quantity).toFixed(2)} TND</span>
                </div>
                {logoPrice > 0 && (
                  <div className="flex justify-between text-blue-600">
                    <span>Logo × {quantity}</span>
                    <span>+{(logoPrice * quantity).toFixed(2)} TND</span>
                  </div>
                )}
                {textPrice > 0 && (
                  <div className="flex justify-between text-blue-600">
                    <span>Personalisation × {quantity}</span>
                    <span>+{(textPrice * quantity).toFixed(2)} TND</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-[#282828] pt-1 border-t border-gray-200">
                  <span>Total</span>
                  <span>{grandTotal.toFixed(2)} TND</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Sticky footer CTA */}
        {!loading && product && (
          <div className="sticky bottom-0 bg-white border-t border-gray-100 px-5 py-4 flex gap-3">
            <Link
              href={`/products/${product.slug}`}
              onClick={onClose}
              className="px-4 py-3 border border-gray-300 rounded-xl text-sm font-medium text-[#282828] hover:bg-gray-50 transition-colors flex items-center gap-1.5 flex-shrink-0"
            >
              View full page
            </Link>
            <button
              onClick={handleAddToCart}
              disabled={!selectedSize || adding || added || dropLocked}
              className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                added
                  ? 'bg-green-600 text-white'
                  : !selectedSize || dropLocked
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-[#282828] text-white hover:bg-gray-800'
              }`}
            >
              {adding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : added ? (
                <><Check className="w-4 h-4" /> Added to cart!</>
              ) : dropLocked && product?.dropAt ? (
                <>Drops in <DropCountdownText dropAt={product.dropAt} /></>
              ) : !selectedSize ? (
                'Select a size'
              ) : (
                <><ShoppingCart className="w-4 h-4" /> {isPreOrder ? 'Pre-order' : 'Add to Cart'} — {grandTotal.toFixed(2)} TND</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
