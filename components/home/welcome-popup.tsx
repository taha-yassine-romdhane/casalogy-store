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
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-3 sm:items-center sm:p-6">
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
        className={`relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[440px] flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl transition-all duration-300 ease-out ${
          isClosing ? 'translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-ink px-6 pb-7 pt-9 sm:px-8">
          <p className="text-xs uppercase tracking-[0.2em] text-sage">What&apos;s new</p>
          <h2 id="welcome-title" className="mt-3 text-[32px] font-normal leading-[1.05] tracking-[-0.04em] text-white">
            We&apos;ve updated your Casalogy experience.
          </h2>
          <p className="mt-3 text-sm leading-6 text-white/75">
            New products to discover and a lot of small things that make shopping easier.
          </p>
        </div>

        <div className="overflow-y-auto px-6 py-6 sm:px-8">
          <ul className="space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#e6f0ec]">
                  <Icon className="h-4 w-4 text-pine" />
                </span>
                <span>
                  <span className="block text-sm text-ink">{title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-6 space-y-2">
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
