"use client"

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useCart } from '@/contexts/cart-context'
import { useAuth } from '@/contexts/auth-context'
import Image from 'next/image'
import { Check, ChevronDown, Copy, CreditCard, Info, Loader2, Lock, Mail, MapPin, Pencil, Plus, ShieldCheck, Ticket, Truck, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { shippingEstimate } from '@/lib/shipping'
import { useRouter } from 'next/navigation'
import { trackInitiateCheckout, trackPurchase } from '@/lib/facebook-pixel'

interface CheckoutForm {
  email: string
  firstName: string
  lastName: string
  phone: string
  address: string
  city: string
  governorate: string
  paymentMethod: 'cash'
}

const tunisianGovernorates = [
  'Tunis', 'Ariana', 'Ben Arous', 'Manouba', 'Nabeul', 'Zaghouan', 'Bizerte',
  'Béja', 'Jendouba', 'Kef', 'Siliana', 'Kairouan', 'Kasserine', 'Sidi Bouzid',
  'Sousse', 'Monastir', 'Mahdia', 'Sfax', 'Gafsa', 'Tozeur', 'Kebili',
  'Gabès', 'Medenine', 'Tataouine'
]

export default function CheckoutPage() {
  const { items, totalAmount, customizationTotal, itemCount, clearCart } = useCart()
  const { user } = useAuth()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [userAddress, setUserAddress] = useState<any>(null)
  const [form, setForm] = useState<CheckoutForm>({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    city: '',
    governorate: '',
    paymentMethod: 'cash'
  })
  const [errors, setErrors] = useState<Partial<CheckoutForm>>({})

  const shippingCost = shippingEstimate(totalAmount)
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const [saveAddress, setSaveAddress] = useState(true)
  const [summaryOpen, setSummaryOpen] = useState(false)
  // Shown above the place-order button instead of a browser pop-up
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Promo code state
  const [promoCode, setPromoCode] = useState('')
  const [promoCodeInput, setPromoCodeInput] = useState('')
  const [promoCodeLoading, setPromoCodeLoading] = useState(false)
  const [promoCodeError, setPromoCodeError] = useState('')
  const [appliedPromo, setAppliedPromo] = useState<{
    id: string
    code: string
    discountType: string
    discountValue: number
    description?: string
  } | null>(null)
  const [discountAmount, setDiscountAmount] = useState(0)

  const finalTotal = totalAmount - discountAmount + shippingCost

  const [showSuccess, setShowSuccess] = useState(false)
  const [copied, setCopied] = useState(false)
  const [orderNumber] = useState(() => 
    `CAS-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substr(2, 3).toUpperCase()}`
  )

  const copyOrderNumber = async () => {
    try {
      await navigator.clipboard.writeText(orderNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy order number:', err)
    }
  }

  const goToHome = () => {
    router.push('/')
  }

  useEffect(() => {
    if (items.length === 0 && !showSuccess) {
      router.push('/cart')
    } else if (items.length > 0) {
      // Track InitiateCheckout when user reaches checkout page
      trackInitiateCheckout({
        value: finalTotal,
        currency: 'TND',
        items: items.map(item => ({
          id: item.productId,
          name: item.productName,
          quantity: item.quantity,
          price: item.price
        }))
      })
    }
  }, [items.length, router, showSuccess, finalTotal, items])

  // Fetch user data and address when logged in
  useEffect(() => {
    if (user) {
      // Auto-fill user information
      setForm(prev => ({
        ...prev,
        email: user.email || '',
        firstName: user.firstName || '',
        lastName: user.lastName || ''
      }))

      // Fetch user's address
      fetchUserAddress()
    }
  }, [user])

  const fetchUserAddress = async () => {
    try {
      const response = await fetch('/api/user/address')
      if (response.ok) {
        const data = await response.json()
        if (data.address) {
          setUserAddress(data.address)
          // Saved as "street, city, governorate"; split it back into the fields
          const parts = String(data.address.address || '').split(',').map((part: string) => part.trim()).filter(Boolean)
          const governorate = data.address.region || (parts.length > 1 ? parts[parts.length - 1] : '')
          if (parts.length > 1 && parts[parts.length - 1] === governorate) parts.pop()
          const city = parts.length > 1 ? parts.pop()! : ''
          setForm(prev => ({
            ...prev,
            phone: prev.phone || String(data.address.phone || ''),
            address: parts.join(', '),
            city,
            governorate: tunisianGovernorates.includes(governorate) ? governorate : ''
          }))
        }
      }
    } catch (error) {
      console.error('Error fetching user address:', error)
    }
  }

  const applyPromoCode = async () => {
    if (!promoCodeInput.trim()) {
      setPromoCodeError('Please enter a promo code')
      return
    }

    setPromoCodeLoading(true)
    setPromoCodeError('')

    try {
      const response = await fetch('/api/promo-codes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: promoCodeInput.trim().toUpperCase(),
          subtotal: totalAmount,
          userId: user?.id
        })
      })

      const data = await response.json()

      if (data.valid) {
        setAppliedPromo(data.promoCode)
        setDiscountAmount(data.discountAmount)
        setPromoCode(data.promoCode.code)
        setPromoCodeInput('')
      } else {
        setPromoCodeError(data.error || 'Invalid promo code')
      }
    } catch (error) {
      console.error('Error validating promo code:', error)
      setPromoCodeError('Failed to validate promo code')
    } finally {
      setPromoCodeLoading(false)
    }
  }

  const removePromoCode = () => {
    setAppliedPromo(null)
    setDiscountAmount(0)
    setPromoCode('')
    setPromoCodeError('')
  }

  const validateForm = (): boolean => {
    const newErrors: Partial<CheckoutForm> = {}

    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) newErrors.email = 'Invalid email format'
    
    if (!form.firstName) newErrors.firstName = 'First name is required'
    if (!form.lastName) newErrors.lastName = 'Last name is required'
    if (!form.phone) newErrors.phone = 'Phone number is required'
    else if (!/^[0-9]{8}$/.test(form.phone.replace(/\s+/g, ''))) newErrors.phone = 'Invalid phone number (8 digits required)'
    
    if (!form.address) newErrors.address = 'Address is required'
    if (!form.city) newErrors.city = 'City is required'
    if (!form.governorate) newErrors.governorate = 'Governorate is required'


    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleInputChange = (field: keyof CheckoutForm, value: string) => {
    // Prevent editing first and last name if user is logged in
    if (user && (field === 'firstName' || field === 'lastName')) {
      return
    }
    
    setForm(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    setSubmitError(null)
    if (!validateForm()) {
      setSubmitError('Please complete the highlighted fields.')
      return
    }

    setIsLoading(true)

    try {
      // Resolve variantIds for all cart items
      const itemsWithVariantIds = await Promise.all(
        items.map(async (item) => {
          try {
            // Find the variant ID based on product, color, and size
            const response = await fetch(`/api/products/${item.productSlug}`)
            if (!response.ok) {
              throw new Error(`Failed to fetch product details for ${item.productSlug}`)
            }

            const productData = await response.json()
            const product = productData.product || productData // Handle both wrapped and unwrapped responses


            // Find the variant that matches the color and size
            let variant = null

            // Search through colorVariants structure
            for (const colorVariant of product.colorVariants || []) {
              if (colorVariant.colorName === item.color) {

                // Found matching color, now find matching size
                const sizeVariant = colorVariant.sizes?.find((s: any) =>
                  s.sizeName === item.size
                )
                if (sizeVariant) {
                  variant = sizeVariant
                  break
                } else {
                }
              }
            }

            if (!variant) {
              throw new Error(`Variant not found for ${item.productName} - ${item.color} - ${item.size}`)
            }

            return {
              productId: item.productId,
              variantId: variant.id, // This should be the size variant ID
              quantity: item.quantity,
              price: item.price,
              colorName: item.color,
              sizeName: item.size,
              customization: item.customization || null
            }
          } catch (error) {
            console.error(`Error resolving variant for item:`, item, error)
            // Fallback: create order item without variantId
            return {
              productId: item.productId,
              variantId: null,
              quantity: item.quantity,
              price: item.price,
              colorName: item.color,
              sizeName: item.size,
              customization: item.customization || null
            }
          }
        })
      )

      // Prepare order data
      const orderData = {
        orderNumber,
        email: form.email || null,
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        address: form.address,
        city: form.city,
        governorate: form.governorate,
        items: itemsWithVariantIds,
        subtotal: totalAmount,
        shippingCost: 0, // Shipping is external service, not included in order
        discountAmount: discountAmount,
        total: totalAmount - discountAmount, // Product total minus discount
        promoCodeId: appliedPromo?.id || null,
        promoCodeUsed: appliedPromo?.code || null,
        notes: notes.trim() || null,
        saveAddress
      }


      // Save order to database
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(orderData)
      })

      if (response.ok) {
        // Track Purchase event with Facebook Pixel
        trackPurchase({
          orderId: orderNumber,
          value: totalAmount - discountAmount, // Track actual paid amount
          currency: 'TND',
          items: items.map(item => ({
            id: item.productId,
            name: item.productName,
            category: '', // Add category if available
            quantity: item.quantity,
            price: item.price
          }))
        })

        // Clear cart and show success dialog
        clearCart()
        setShowSuccess(true)
      } else {
        const errorData = await response.json()
        console.error('Failed to create order:', errorData)
        const stockDetail = errorData.variant
          ? ` (${errorData.variant}: ${errorData.available} available, ${errorData.requested} requested)`
          : ''
        setSubmitError(`We could not place your order: ${errorData.error || 'unknown error'}${stockDetail}`)
      }
    } catch (error) {
      console.error('Checkout error:', error)
      setSubmitError('Something went wrong while placing your order. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (items.length === 0 && !showSuccess) {
    return null
  }

  const money = (value: number) => `${value.toFixed(2)} TND`
  const initials = user ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase() : ''

  const inputClass = (field: keyof CheckoutForm) =>
    cn(
      'h-12 w-full rounded-xl border bg-white px-4 text-sm text-ink placeholder:text-[#a1a7a2] focus:outline-none',
      errors[field] ? 'border-[#b83f48]' : 'border-field focus:border-ink',
    )
  const savedClass = 'flex h-12 w-full items-center justify-between rounded-xl border border-line bg-[#f1f2ef] px-4 text-sm text-ink'

  const field = (
    id: keyof CheckoutForm,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div>
      <label htmlFor={`checkout-${id}`} className="mb-2 block text-sm text-[#39423e]">
        {label}
      </label>
      <input
        id={`checkout-${id}`}
        value={form[id]}
        onChange={e => handleInputChange(id, e.target.value)}
        aria-invalid={!!errors[id]}
        aria-describedby={errors[id] ? `checkout-${id}-error` : undefined}
        className={inputClass(id)}
        {...props}
      />
      {errors[id] && (
        <p id={`checkout-${id}-error`} className="mt-1.5 text-xs text-[#a52b35]">
          {errors[id]}
        </p>
      )}
    </div>
  )

  const savedField = (label: string, value: string) => (
    <div>
      <p className="mb-2 text-sm text-[#6f7772]">{label}</p>
      <p className={savedClass}>
        <span className="truncate">{value}</span>
        <span className="text-[10px] text-[#909791]">Saved</span>
      </p>
    </div>
  )

  const stepCard = (step: number, Icon: typeof Mail, title: string, help: string, children: React.ReactNode) => (
    <section className="rounded-[22px] border border-line bg-white p-5 shadow-[0_1px_2px_rgba(31,41,39,0.04)] sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#e5efeb]">
          <Icon className="h-5 w-5 text-ink" strokeWidth={1.5} />
        </span>
        <div>
          <p className="text-[10px] uppercase leading-[15px] tracking-[0.14em] text-[#7d8781]">Step {step}</p>
          <h2 className="mt-0.5 text-lg font-normal leading-7 tracking-[-0.02em] text-ink">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-[#737b76]">{help}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )

  const summaryContent = (
    <>
      <ul className="space-y-5">
        {items.map(item => (
          <li key={item.id} className="flex gap-3.5">
            <span className="relative h-[74px] w-[62px] flex-shrink-0 overflow-hidden rounded-xl bg-stone">
              {item.image && <Image src={item.image} alt="" fill sizes="62px" className="object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-ink">{item.productName}</span>
              <span className="mt-1 block text-xs text-[#747c77]">
                {item.color} · {item.size} · Qty: {item.quantity}
              </span>
              {item.isPreOrder && (
                <span className="mt-1.5 inline-block rounded-full bg-mist px-2 py-0.5 text-[10px] text-ink">Pre-order</span>
              )}
              {item.customization && (
                <span className="mt-1.5 flex items-start gap-1.5 text-xs text-moss">
                  <Pencil className="mt-0.5 h-3 w-3 flex-shrink-0" />
                  <span className="line-clamp-2">{item.customization}</span>
                </span>
              )}
              <span className="mt-2 block text-sm text-ink">
                {money((item.price + (item.customizationPrice || 0)) * item.quantity)}
              </span>
            </span>
            <Link href="/cart" className="text-xs text-moss underline underline-offset-2">
              Edit
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 border-t border-[#e2e4df] pt-5">
        <p className="flex items-center gap-2 text-sm text-ink">
          <Ticket className="h-4 w-4" /> Promo code
        </p>
        {appliedPromo ? (
          <p className="mt-2 flex items-center justify-between rounded-xl border border-[#cae1d6] bg-[#edf7f2] px-3 py-2.5 text-sm text-ink">
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 text-pine" /> {appliedPromo.code}
            </span>
            <button type="button" onClick={removePromoCode} aria-label="Remove promo code" className="p-1 text-muted hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </p>
        ) : (
          <>
            <div className="mt-2 flex gap-2">
              <label htmlFor="promo-code" className="sr-only">
                Promo code
              </label>
              <input
                id="promo-code"
                value={promoCodeInput}
                onChange={e => {
                  setPromoCodeInput(e.target.value.toUpperCase())
                  setPromoCodeError('')
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    applyPromoCode()
                  }
                }}
                placeholder="ENTER CODE"
                className="h-[42px] min-w-0 flex-1 rounded-xl border border-field bg-white px-3 text-sm uppercase text-ink placeholder:text-ink/50 focus:border-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={applyPromoCode}
                disabled={promoCodeLoading || !promoCodeInput.trim()}
                className="flex h-[42px] items-center rounded-xl bg-[#e8ece8] px-4 text-sm text-ink transition-opacity disabled:opacity-45"
              >
                {promoCodeLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
              </button>
            </div>
            {promoCodeError && <p className="mt-1.5 text-xs text-[#a52b35]">{promoCodeError}</p>}
          </>
        )}
      </div>

      <dl className="mt-6 space-y-3 border-t border-[#e2e4df] pt-5 text-sm">
        <div className="flex justify-between">
          <dt className="text-[#66706a]">Subtotal</dt>
          <dd className="text-ink">{money(totalAmount)}</dd>
        </div>
        {customizationTotal > 0 && (
          <div className="flex justify-between text-xs">
            <dt className="text-[#66706a]">Includes personalization</dt>
            <dd className="text-ink">{money(customizationTotal)}</dd>
          </div>
        )}
        {discountAmount > 0 && (
          <div className="flex justify-between">
            <dt className="text-[#66706a]">Discount</dt>
            <dd className="text-pine">−{money(discountAmount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="flex items-center gap-2 text-[#66706a]">
            <Truck className="h-4 w-4" /> Shipping estimate
          </dt>
          <dd className="text-ink">{shippingCost === 0 ? 'Free' : money(shippingCost)}</dd>
        </div>
        <div className="flex items-end justify-between border-t border-[#e2e4df] pt-4">
          <dt className="text-base text-ink">Total</dt>
          <dd className="text-2xl leading-8 tracking-[-0.03em] text-ink">{money(finalTotal)}</dd>
        </div>
      </dl>

      <p className="mt-4 flex gap-2 rounded-xl bg-[#fff8df] p-3 text-[11px] leading-5 text-[#75551b]">
        <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
        Shipping is estimated and included in this total. Our delivery partner will confirm it before dispatch.
      </p>
    </>
  )

  const placeOrderButton = (className: string) => (
    <button
      type="submit"
      form="checkout-form"
      disabled={isLoading}
      className={cn(
        'flex w-full items-center justify-center rounded-full bg-ink text-white shadow-lg transition-colors hover:bg-char disabled:opacity-70',
        className,
      )}
    >
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-5 w-5" />}
      {isLoading ? 'Placing your order…' : `Place order · ${money(finalTotal)}`}
    </button>
  )

  return (
    <>
      {/* Order confirmation */}
      {showSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#f6f7f4] p-4" role="dialog" aria-modal="true" aria-labelledby="order-placed-title">
          <div className="w-full max-w-md rounded-[22px] border border-line bg-white p-8 text-center shadow-[0_8px_30px_rgba(31,41,39,0.06)]">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e5efeb]">
              <Check className="h-8 w-8 text-pine" />
            </span>
            <h2 id="order-placed-title" className="mt-6 text-3xl font-normal tracking-[-0.04em] text-ink">
              Order placed
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">Thank you for your order. Please keep your order number:</p>

            <div className="mt-6 rounded-2xl bg-[#edf3ef] p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-[#64716c]">Order number</p>
              <div className="mt-2 flex items-center justify-center gap-3">
                <p className="font-mono text-xl text-ink">{orderNumber}</p>
                <button
                  type="button"
                  onClick={copyOrderNumber}
                  aria-label="Copy order number"
                  className="rounded-full bg-ink p-2 text-white hover:bg-char"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 h-4 text-xs text-pine" aria-live="polite">
                {copied ? 'Copied to clipboard' : ''}
              </p>
            </div>

            <button type="button" onClick={goToHome} className="mt-6 h-12 w-full rounded-full bg-ink text-sm text-white hover:bg-char">
              Continue shopping
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1240px] px-4 pb-28 pt-8 lg:px-6 lg:pb-20 lg:pt-12">
        <p className="text-xs uppercase tracking-[0.16em] text-moss">Almost there</p>
        <h1 className="mt-2 text-4xl font-normal leading-10 tracking-[-0.045em] text-ink lg:text-5xl lg:leading-none">Checkout</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-[#6b746f]">
          {user
            ? 'Your account details are ready. Add your delivery information and place your order.'
            : 'Add your contact and delivery information and place your order. No account needed.'}
        </p>

        {/* Collapsible order summary on phones */}
        <div className="mt-8 rounded-2xl border border-[#dce0da] bg-white lg:hidden">
          <button
            type="button"
            onClick={() => setSummaryOpen(open => !open)}
            aria-expanded={summaryOpen}
            className="flex w-full items-center justify-between gap-3 p-4 text-left"
          >
            <span>
              <span className="block text-sm text-ink">
                Order summary · {itemCount} item{itemCount === 1 ? '' : 's'}
              </span>
              <span className="mt-1 block text-xs text-[#737b76]">Tap to {summaryOpen ? 'hide' : 'review'} your order</span>
            </span>
            <span className="flex items-center gap-3 text-base text-ink">
              {money(finalTotal)}
              <ChevronDown className={cn('h-4 w-4 transition-transform', summaryOpen && 'rotate-180')} />
            </span>
          </button>
          {summaryOpen && <div className="border-t border-[#dce0da] p-4">{summaryContent}</div>}
        </div>

        <div className="mt-5 grid gap-14 lg:mt-8 lg:grid-cols-[1fr_430px]">
          <form id="checkout-form" onSubmit={handleSubmit} noValidate className="space-y-5">
            {user && (
              <div className="flex items-center gap-3 rounded-2xl border border-[#cae1d6] bg-[#edf7f2] p-4">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-pine text-xs text-white">
                  {initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-ink">
                    Checking out as {user.firstName} {user.lastName}
                  </span>
                  <span className="block truncate text-xs text-[#65706a]">{user.email} · Details saved from your account</span>
                </span>
                <Check className="h-5 w-5 flex-shrink-0 text-pine" />
              </div>
            )}

            {stepCard(
              1,
              Mail,
              'Contact details',
              "We'll only use these details for order and delivery updates.",
              <div className="grid gap-4 sm:grid-cols-2">
                {field('email', 'Email address (optional)', { type: 'email', autoComplete: 'email', placeholder: 'you@example.com' })}
                {field('phone', 'Phone number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', placeholder: '12 345 678' })}
                <div className="grid grid-cols-2 gap-4 sm:col-span-2">
                  {user ? savedField('First name', form.firstName) : field('firstName', 'First name', { autoComplete: 'given-name' })}
                  {user ? savedField('Last name', form.lastName) : field('lastName', 'Last name', { autoComplete: 'family-name' })}
                </div>
              </div>,
            )}

            {stepCard(
              2,
              MapPin,
              'Delivery address',
              'Where should we send your order?',
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    {field('address', 'Street address', { autoComplete: 'street-address', placeholder: '123 Avenue Habib Bourguiba' })}
                  </div>
                  {field('city', 'City', { autoComplete: 'address-level2', placeholder: 'Tunis' })}
                  <div>
                    <label htmlFor="checkout-governorate" className="mb-2 block text-sm text-[#39423e]">
                      Governorate
                    </label>
                    <div className="relative">
                      <select
                        id="checkout-governorate"
                        value={form.governorate}
                        onChange={e => handleInputChange('governorate', e.target.value)}
                        aria-invalid={!!errors.governorate}
                        className={cn(inputClass('governorate'), 'appearance-none pr-10', !form.governorate && 'text-[#a1a7a2]')}
                      >
                        <option value="">Select governorate</option>
                        {tunisianGovernorates.map(gov => (
                          <option key={gov} value={gov}>
                            {gov}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink" />
                    </div>
                    {errors.governorate && <p className="mt-1.5 text-xs text-[#a52b35]">{errors.governorate}</p>}
                  </div>
                </div>

                {showNotes ? (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotes(false)
                        setNotes('')
                      }}
                      className="flex items-center gap-2 text-sm text-moss"
                    >
                      <X className="h-4 w-4" /> Remove delivery note
                    </button>
                    <label htmlFor="checkout-notes" className="sr-only">
                      Delivery instructions
                    </label>
                    <textarea
                      id="checkout-notes"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      maxLength={140}
                      rows={3}
                      placeholder="Building, floor, nearby landmark..."
                      className="mt-3 w-full resize-none rounded-xl border border-field bg-white px-4 py-3 text-sm text-ink placeholder:text-[#a1a7a2] focus:border-ink focus:outline-none"
                    />
                    <p className="mt-1 text-right text-[11px] text-subtle">{notes.length}/140</p>
                  </div>
                ) : (
                  <button type="button" onClick={() => setShowNotes(true)} className="mt-4 flex items-center gap-2 text-sm text-moss">
                    <Plus className="h-4 w-4" /> Add delivery instructions (optional)
                  </button>
                )}

                {user && (
                  <label className="mt-4 flex cursor-pointer gap-3 rounded-xl bg-[#f3f5f2] p-3">
                    <input
                      type="checkbox"
                      checked={saveAddress}
                      onChange={e => setSaveAddress(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded-[2px] accent-[#385f58]"
                    />
                    <span>
                      <span className="block text-sm text-ink">Save this address for next time</span>
                      <span className="mt-0.5 block text-xs text-[#737b76]">Skip these fields on your next order.</span>
                    </span>
                  </label>
                )}
              </>,
            )}

            {stepCard(
              3,
              CreditCard,
              'Payment',
              'No card details needed.',
              <div className="flex gap-3 rounded-2xl border-[1.5px] border-pine bg-[#eef5f1] p-4">
                <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-pine">
                  <Check className="h-3.5 w-3.5 text-white" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm text-ink">Cash on Delivery</span>
                  <span className="mt-1 block text-xs leading-5 text-[#66706a]">Pay in cash when your order arrives at your doorstep.</span>
                </span>
                <span className="h-fit rounded-full bg-white px-2 py-1 text-[10px] leading-[15px] text-moss">Selected</span>
              </div>,
            )}

            {submitError && (
              <p role="alert" className="rounded-xl bg-[#f8dddd] px-4 py-3 text-sm text-[#9c2833]">
                {submitError}
              </p>
            )}

            <div className="hidden lg:block">
              {placeOrderButton('h-14 gap-3 px-6 text-base')}
              <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[#737b76]">
                <ShieldCheck className="h-4 w-4" /> Your information is encrypted and secure
              </p>
            </div>
          </form>

          <aside className="hidden lg:block">
            <div className="sticky top-6 rounded-[22px] border border-line bg-white p-6 shadow-[0_8px_30px_rgba(31,41,39,0.06)]">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-normal leading-7 tracking-[-0.03em] text-ink">Order summary</h2>
                <span className="rounded-full bg-mist px-2.5 py-1 text-xs text-ink">
                  {itemCount} item{itemCount === 1 ? '' : 's'}
                </span>
              </div>
              {summaryContent}
            </div>
          </aside>
        </div>
      </div>

      {/* Sticky place-order bar on phones */}
      {!showSuccess && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dce0da] bg-white/95 p-3 shadow-[0_-8px_25px_rgba(31,41,39,0.1)] backdrop-blur lg:hidden">
          {placeOrderButton('h-12 gap-2 text-sm')}
        </div>
      )}
    </>
  )
}
