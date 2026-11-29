"use client"

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, CalendarDays, Check, Copy, Sparkles, Tag, X } from 'lucide-react'
import { useStoreConfig } from '@/contexts/store-config-context'
import { AnnouncementItem } from '@/lib/announcement'

const storageKey = (version: string) => `casalogy_announcement_${version}`
/** Key used before announcements became editable; honoured so nobody sees the same popup twice */
const LEGACY_KEYS: Record<string, string> = { casalogy_welcome_2026_11: 'casalogy_welcome_2026_11' }

const ICONS = { news: Sparkles, promo: Tag, event: CalendarDays, product: Sparkles }

/**
 * Announcement shown once per visitor and per version. Its content comes from
 * Admin > Announcements: news, promo codes, products and events.
 */
export function WelcomePopup() {
  const { announcement, products } = useStoreConfig()
  const [isVisible, setIsVisible] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const version = announcement?.version
  const enabled = !!announcement?.enabled

  useEffect(() => {
    if (!version || !enabled) return
    let seen = false
    try {
      seen =
        localStorage.getItem(storageKey(version)) === 'seen' ||
        (!!LEGACY_KEYS[version] && localStorage.getItem(LEGACY_KEYS[version]) === 'seen')
    } catch {
      // Storage unavailable (private mode): show it, it just will not be remembered
    }
    if (seen) return
    const timer = setTimeout(() => setIsVisible(true), 1200)
    return () => clearTimeout(timer)
  }, [version, enabled])

  // Lock the page behind the popup and let Escape close it
  useEffect(() => {
    if (!isVisible) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible])

  const handleClose = () => {
    try {
      if (version) localStorage.setItem(storageKey(version), 'seen')
    } catch {
      // Not remembered; nothing else to do
    }
    setIsClosing(true)
    setTimeout(() => {
      setIsVisible(false)
      setIsClosing(false)
    }, 250)
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      setTimeout(() => setCopiedCode(null), 2000)
    } catch {
      // Clipboard blocked: the code is still visible to type in
    }
  }

  if (!isVisible || !announcement) return null

  const renderItem = (item: AnnouncementItem) => {
    if (item.type === 'product') {
      const product = products[item.productId]
      if (!product) return null
      return (
        <li key={item.id}>
          <Link
            href={`/products/${product.slug}`}
            onClick={handleClose}
            className="flex items-center gap-3 rounded-2xl border border-line p-2 transition-colors hover:border-ink"
          >
            <span className="relative h-16 w-[52px] flex-shrink-0 overflow-hidden rounded-xl bg-stone">
              {product.image && <Image src={product.image} alt="" fill sizes="52px" className="object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] uppercase tracking-[0.14em] text-moss">{item.title || 'New product'}</span>
              <span className="mt-0.5 block truncate text-sm text-ink">{product.name}</span>
              <span className="mt-0.5 block text-xs text-muted">
                {product.price.toFixed(2)} TND
                {product.comparePrice && product.comparePrice > product.price && (
                  <span className="ml-2 text-subtle line-through">{product.comparePrice.toFixed(2)} TND</span>
                )}
              </span>
            </span>
            <ArrowRight className="mr-1 h-4 w-4 flex-shrink-0 text-ink" />
          </Link>
        </li>
      )
    }

    const Icon = ICONS[item.type]
    const body = (
      <>
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#e6f0ec]">
          <Icon className="h-4 w-4 text-pine" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-ink">{item.title}</span>
          {item.type === 'event' && item.date && <span className="mt-0.5 block text-xs text-moss">{item.date}</span>}
          {item.text && <span className="mt-0.5 block text-xs leading-5 text-muted">{item.text}</span>}
        </span>
      </>
    )

    return (
      <li key={item.id}>
        {item.link ? (
          <Link href={item.link} onClick={handleClose} className="flex items-start gap-3 rounded-xl transition-opacity hover:opacity-80">
            {body}
          </Link>
        ) : (
          <div className="flex items-start gap-3">{body}</div>
        )}
        {item.type === 'promo' && item.promoCode && (
          <button
            type="button"
            onClick={() => copyCode(item.promoCode)}
            className="ml-12 mt-2 inline-flex items-center gap-2 rounded-full border border-dashed border-pine bg-[#edf7f2] px-3 py-1.5 font-mono text-xs text-pine"
          >
            {item.promoCode}
            {copiedCode === item.promoCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="font-sans">{copiedCode === item.promoCode ? 'Copied' : 'Copy code'}</span>
          </button>
        )}
      </li>
    )
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={handleClose}
        className={`absolute inset-0 bg-ink/60 backdrop-blur-sm transition-opacity duration-300 ${isClosing ? 'opacity-0' : 'opacity-100'}`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className={`relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl transition-all duration-300 ease-out sm:max-h-[calc(100dvh-3rem)] sm:max-w-[440px] sm:rounded-[28px] ${
          isClosing ? 'translate-y-full sm:translate-y-4 sm:opacity-0' : 'welcome-sheet-in translate-y-0 opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 sm:right-4 sm:top-4"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex-shrink-0 bg-ink px-5 pb-5 pt-3 sm:px-8 sm:pb-7 sm:pt-9">
          {/* Grab handle: signals a sheet on phones */}
          <span className="mx-auto mb-4 block h-1 w-10 rounded-full bg-white/30 sm:hidden" aria-hidden="true" />
          {announcement.eyebrow && (
            <p className="text-[11px] uppercase tracking-[0.2em] text-sage sm:text-xs">{announcement.eyebrow}</p>
          )}
          <h2
            id="welcome-title"
            className="mt-2 pr-10 text-2xl font-normal leading-[1.1] tracking-[-0.04em] text-white sm:mt-3 sm:pr-0 sm:text-[32px] sm:leading-[1.05]"
          >
            {announcement.title}
          </h2>
          {announcement.text && (
            <p className="mt-2 text-[13px] leading-5 text-white/75 sm:mt-3 sm:text-sm sm:leading-6">{announcement.text}</p>
          )}
        </div>

        <div className="overflow-y-auto px-5 pt-5 sm:px-8 sm:py-6" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
          {announcement.items.length > 0 && <ul className="space-y-3.5 sm:space-y-4">{announcement.items.map(renderItem)}</ul>}

          <div className="mt-5 grid grid-cols-1 gap-2 sm:mt-6">
            {announcement.buttonLabel && announcement.buttonLink && (
              <Link
                href={announcement.buttonLink}
                onClick={handleClose}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm text-white transition-colors hover:bg-char"
              >
                {announcement.buttonLabel} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="h-12 w-full rounded-full border border-field text-sm text-ink transition-colors hover:border-ink"
            >
              Keep browsing
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
