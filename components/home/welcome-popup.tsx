"use client"

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Heart, Ruler, ShoppingBag, Sparkles, X } from 'lucide-react'

/**
 * Bump this when there is something new to announce: every visitor then sees
 * the popup once more, including people who dismissed an earlier one.
 */
const POPUP_VERSION = 'casalogy_welcome_2026_11'

const HIGHLIGHTS = [
  { icon: Sparkles, title: 'A brand new look', text: 'A calmer, faster store that is easier to browse on your phone.' },
  { icon: ShoppingBag, title: 'New products and colours', text: 'Fresh scrubs and lab coats, with drops and pre-orders on the way.' },
  { icon: Ruler, title: 'Find your size faster', text: 'Clearer size choices on every product and an easier size guide.' },
  { icon: Heart, title: 'Save what you love', text: 'Tap the heart on any product to keep it in your wishlist.' },
]

export function WelcomePopup() {
  const [isVisible, setIsVisible] = useState(false)
  const [isClosing, setIsClosing] = useState(false)

  useEffect(() => {
    let seen = false
    try {
      seen = localStorage.getItem(POPUP_VERSION) === 'seen'
    } catch {
      // Storage unavailable (private mode): show it, it just will not be remembered
    }
    if (seen) return
    const timer = setTimeout(() => setIsVisible(true), 1200)
    return () => clearTimeout(timer)
  }, [])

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
      localStorage.setItem(POPUP_VERSION, 'seen')
    } catch {
      // Not remembered; nothing else to do
    }
    setIsClosing(true)
    setTimeout(() => {
      setIsVisible(false)
      setIsClosing(false)
    }, 250)
  }

  if (!isVisible) return null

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
          <p className="text-[11px] uppercase tracking-[0.2em] text-sage sm:text-xs">What&apos;s new</p>
          <h2 id="welcome-title" className="mt-2 pr-10 text-2xl font-normal leading-[1.1] tracking-[-0.04em] text-white sm:mt-3 sm:pr-0 sm:text-[32px] sm:leading-[1.05]">
            We&apos;ve updated your Casalogy experience.
          </h2>
          <p className="mt-2 text-[13px] leading-5 text-white/75 sm:mt-3 sm:text-sm sm:leading-6">
            New products to discover and a lot of small things that make shopping easier.
          </p>
        </div>

        <div className="overflow-y-auto px-5 pt-5 sm:px-8 sm:py-6" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
          <ul className="space-y-3.5 sm:space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#e6f0ec]">
                  <Icon className="h-4 w-4 text-pine" />
                </span>
                <span>
                  <span className="block text-sm text-ink">{title}</span>
                  <span className="mt-0.5 hidden text-xs leading-5 text-muted min-[380px]:block">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-5 grid grid-cols-1 gap-2 sm:mt-6">
            <Link
              href="/new-arrivals"
              onClick={handleClose}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm text-white transition-colors hover:bg-char"
            >
              See what&apos;s new <ArrowRight className="h-4 w-4" />
            </Link>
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
