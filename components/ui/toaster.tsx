"use client"

import { useEffect, useState } from 'react'
import { Check, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tone = 'success' | 'error'
interface Toast {
  id: number
  text: string
  tone: Tone
}

const EVENT = 'casalogy:notify'

/** Show a short message at the bottom of the screen. Use instead of alert(). */
export function notify(text: string, tone: Tone = 'error') {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { text, tone } }))
}

/** Mounted once in the storefront layout; renders messages sent with notify(). */
export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    const handle = (event: Event) => {
      const { text, tone } = (event as CustomEvent<{ text: string; tone: Tone }>).detail
      const id = Date.now() + Math.random()
      setToasts((current) => [...current.slice(-2), { id, text, tone }])
      setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 6000)
    }
    window.addEventListener(EVENT, handle)
    return () => window.removeEventListener(EVENT, handle)
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-lg',
            toast.tone === 'error' ? 'bg-[#f8dddd] text-[#9c2833]' : 'bg-ink text-white',
          )}
        >
          {toast.tone === 'error' ? <Info className="mt-0.5 h-4 w-4 flex-shrink-0" /> : <Check className="mt-0.5 h-4 w-4 flex-shrink-0" />}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
