"use client"

import { useState } from 'react'
import { amountToFreeShipping, shippingCostFor } from '@/lib/shipping'
import { useShipping } from '@/contexts/store-config-context'
import { useCart } from '@/contexts/cart-context'
import Link from 'next/link'
import Image from 'next/image'
import { Plus, Minus, Trash2, ArrowLeft, ShoppingBag, Truck, Pencil, X, Check } from 'lucide-react'

export default function CartPage() {
  const { items, itemCount, totalAmount, customizationTotal, updateQuantity, updateCustomization, removeItem, clearCart } = useCart()
  const [editingCustomization, setEditingCustomization] = useState<string | null>(null)
  const [customizationText, setCustomizationText] = useState('')

  const productsSubtotal = totalAmount - customizationTotal
  const shipping = useShipping()
  const shippingCost = shippingCostFor(totalAmount, shipping)
  const toFreeShipping = amountToFreeShipping(totalAmount, shipping)
  const finalTotal = totalAmount + shippingCost

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-paper py-16">
        <div className="max-w-4xl mx-auto px-4 lg:px-8">
          <div className="text-center">
            <ShoppingBag className="w-16 h-16 text-subtle mx-auto mb-6" />
            <h1 className="text-3xl font-normal tracking-[-0.03em] text-ink mb-4">Your cart is empty</h1>
            <p className="text-muted mb-8">
              Add some medical scrubs and accessories to get started
            </p>
            <Link
              href="/scrubs"
              className="bg-ink text-white px-8 py-3 rounded-lg hover:bg-char transition-colors font-medium"
            >
              Shop Scrubs
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper py-8">
      <div className="max-w-6xl mx-auto px-4 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-normal tracking-[-0.03em] text-ink">Shopping Cart</h1>
            <p className="text-muted mt-2">{itemCount} {itemCount === 1 ? 'item' : 'items'} in your cart</p>
          </div>
          <Link
            href="/scrubs"
            className="flex items-center text-ink hover:opacity-70 transition-opacity"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Continue Shopping
          </Link>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg border border-line divide-y divide-line">
              {items.map((item) => (
                <div key={item.id} className="p-6">
                  <div className="flex flex-col sm:flex-row gap-4">
                    {/* Product Image */}
                    <div className="w-28 h-28 sm:w-24 sm:h-24 bg-mist rounded-lg flex-shrink-0 flex items-center justify-center mx-auto sm:mx-0">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.productName}
                          width={112}
                          height={112}
                          className="w-full h-full object-cover rounded-lg"
                        />
                      ) : (
                        <ShoppingBag className="w-8 h-8 text-subtle" />
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/products/${item.productSlug}`}
                        className="font-medium text-base sm:text-lg text-ink hover:text-pine transition-colors line-clamp-2"
                      >
                        {item.productName}
                      </Link>
                      
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-2 text-sm text-muted">
                        <span>Color: <span className="font-medium text-ink">{item.color}</span></span>
                        <span>Size: <span className="font-medium text-ink">{item.size}</span></span>
                        {item.isPreOrder && <span className="inline-block bg-mint text-ink text-xs font-medium px-2 py-0.5 rounded-full">Pre-order</span>}
                      </div>

                      {/* Customization Display/Edit */}
                      {item.customization || editingCustomization === item.id ? (
                        <div className="mt-3">
                          {editingCustomization === item.id ? (
                            <div className="bg-mist rounded-lg p-3 border border-line">
                              <div className="flex items-center gap-2 mb-2">
                                <Pencil className="w-4 h-4 text-pine" />
                                <span className="text-sm font-medium text-ink">Edit Personalization</span>
                              </div>
                              <textarea
                                value={customizationText}
                                onChange={(e) => setCustomizationText(e.target.value)}
                                placeholder="Describe your customization..."
                                rows={2}
                                maxLength={500}
                                className="w-full px-3 py-2 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pine resize-none"
                              />
                              <div className="flex items-center justify-between mt-2">
                                <span className="text-xs text-muted">{customizationText.length}/500</span>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => {
                                      setEditingCustomization(null)
                                      setCustomizationText('')
                                    }}
                                    className="px-3 py-1.5 text-sm text-muted hover:bg-mist rounded-lg transition-colors flex items-center gap-1"
                                  >
                                    <X className="w-4 h-4" />
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => {
                                      updateCustomization(item.id, customizationText)
                                      setEditingCustomization(null)
                                      setCustomizationText('')
                                    }}
                                    className="px-3 py-1.5 text-sm bg-ink text-white rounded-lg hover:bg-ink transition-colors flex items-center gap-1"
                                  >
                                    <Check className="w-4 h-4" />
                                    Save
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-mist rounded-lg p-3 border border-line">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 flex-1">
                                  <Pencil className="w-4 h-4 text-pine flex-shrink-0 mt-0.5" />
                                  <div>
                                    <span className="text-xs font-medium text-ink block mb-1">Personalization:</span>
                                    <p className="text-sm text-ink">{item.customization}</p>
                                  </div>
                                </div>
                                <button
                                  onClick={() => {
                                    setEditingCustomization(item.id)
                                    setCustomizationText(item.customization || '')
                                  }}
                                  className="p-1.5 hover:bg-mist rounded-lg transition-colors flex-shrink-0"
                                  title="Edit customization"
                                >
                                  <Pencil className="w-4 h-4 text-pine" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setEditingCustomization(item.id)
                            setCustomizationText('')
                          }}
                          className="mt-3 text-sm text-pine hover:text-ink flex items-center gap-1.5 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                          Add personalization
                        </button>
                      )}

                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-4">
                        {/* Quantity Controls */}
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted">Quantity:</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.productName}`}
                              className="p-2.5 sm:p-2 hover:bg-mist rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200 disabled:opacity-50"
                              disabled={item.quantity <= 1}
                            >
                              <Minus className="w-4 h-4 text-muted" />
                            </button>
                            <span className="text-lg font-medium text-ink px-4 py-2 bg-mist rounded-lg min-w-[3rem] text-center">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              aria-label={`Increase quantity of ${item.productName}`}
                              className="p-2.5 sm:p-2 hover:bg-mist rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200 disabled:opacity-50"
                              disabled={item.quantity >= item.maxQuantity}
                            >
                              <Plus className="w-4 h-4 text-muted" />
                            </button>
                          </div>
                        </div>

                        {/* Price and Remove */}
                        <div className="flex items-center justify-between sm:justify-end gap-4 w-full">
                          <div className="text-right">
                            <div className="text-lg font-medium text-ink">
                              {((item.price + (item.customizationPrice || 0)) * item.quantity).toFixed(2)} TND
                            </div>
                            <div className="text-sm text-muted">
                              {item.price} TND each
                            </div>
                            {item.customizationPrice ? (
                              <div className="text-xs text-pine">
                                +{item.customizationPrice.toFixed(2)} TND personalisation
                              </div>
                            ) : null}
                          </div>
                          <button
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.productName} from cart`}
                            className="p-2.5 sm:p-2 hover:bg-red-50 rounded-lg transition-colors text-red-500 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-200"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Clear Cart */}
            <div className="mt-6">
              <button
                onClick={clearCart}
                className="text-red-600 hover:text-red-800 font-medium transition-colors"
              >
                Clear Cart
              </button>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-line p-6 lg:sticky lg:top-8">
              <h2 className="text-xl font-normal tracking-[-0.03em] text-ink mb-6">Order Summary</h2>
              
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-ink font-medium">Subtotal ({itemCount} items)</span>
                  <span className="font-medium text-ink">{productsSubtotal.toFixed(2)} TND</span>
                </div>

                {customizationTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-pine font-medium flex items-center gap-1">
                      <Pencil className="w-4 h-4" />
                      Personalisation
                    </span>
                    <span className="font-medium text-pine">+{customizationTotal.toFixed(2)} TND</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span className="text-ink font-medium flex items-center">
                    <Truck className="w-4 h-4 mr-2" />
                    Shipping
                  </span>
                  <span className="font-medium text-ink">
                    {shippingCost === 0 ? 'Free' : `${shippingCost.toFixed(2)} TND`}
                  </span>
                </div>

                <div className="border-t border-line pt-4">
                  <div className="flex justify-between text-xl">
                    <span className="font-medium text-ink">Total</span>
                    <span className="font-medium text-ink">{finalTotal.toFixed(2)} TND</span>
                  </div>
                </div>
              </div>

              {/* Free Shipping Notice */}
              {toFreeShipping !== null && (
                <div className="mt-6 p-4 bg-mist rounded-lg">
                  <p className="text-sm text-ink">
                    Add {toFreeShipping.toFixed(2)} TND more for free shipping!
                  </p>
                </div>
              )}

              {/* Checkout Button */}
              <Link
                href="/checkout"
                className="w-full bg-ink text-white py-4 px-6 rounded-lg hover:bg-char transition-colors font-medium mt-6 block text-center"
              >
                Proceed to Checkout
              </Link>
              
              <Link
                href="/scrubs"
                className="w-full bg-mist text-ink py-3 px-6 rounded-lg hover:bg-stone transition-colors font-medium mt-3 block text-center"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}