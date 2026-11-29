"use client"

import { useState } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

type Variant = 'band' | 'box' | 'footer'

const COPY: Record<Variant, { placeholder: string; button: string }> = {
  band: { placeholder: 'Your email address', button: 'Join the list' },
  box: { placeholder: 'Email address', button: 'Subscribe' },
  footer: { placeholder: 'Email address', button: 'Join' },
}

/** Email sign-up used by the home band, the shop box and the footer. */
export function NewsletterForm({ variant, source }: { variant: Variant; source: string }) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const copy = COPY[variant]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (status === 'sending') return
    setError(null)
    setStatus('sending')
    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Could not save your email. Please try again.')
      setStatus('done')
      setEmail('')
    } catch (err) {
      setStatus('idle')
      setError(err instanceof Error ? err.message : 'Could not save your email. Please try again.')
    }
  }

  if (status === 'done') {
    return (
      <p
        role="status"
        className={cn(
          'flex items-center gap-2 text-sm',
          variant === 'footer' ? 'text-white/80' : 'justify-center text-ink',
          variant === 'box' && 'md:justify-end',
        )}
      >
        <Check className="h-4 w-4" /> You&apos;re on the list. Thank you!
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div
        className={cn(
          'flex w-full',
          variant === 'band' && 'flex-col gap-2 rounded-[20px] bg-white p-2 shadow-sm sm:flex-row sm:items-center',
          variant === 'box' && 'overflow-hidden rounded-md border border-field bg-white',
          variant === 'footer' && 'overflow-hidden bg-white',
        )}
      >
        <label htmlFor={`newsletter-${source}`} className="sr-only">
          Email address
        </label>
        <input
          id={`newsletter-${source}`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(null)
          }}
          placeholder={copy.placeholder}
          aria-invalid={!!error}
          className={cn(
            'min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink/50 focus:outline-none',
            variant === 'band' ? 'px-5 py-3' : 'px-4 py-3',
            variant === 'footer' && 'py-2.5 px-3',
          )}
        />
        <button
          type="submit"
          disabled={status === 'sending'}
          className={cn(
            'flex-shrink-0 text-sm transition-colors disabled:opacity-60',
            variant === 'band' && 'h-11 rounded-xl bg-ink px-7 text-white hover:bg-char',
            variant === 'box' && 'bg-ink px-5 py-3 text-white hover:bg-char',
            variant === 'footer' && 'bg-mint px-4 py-2.5 text-xs text-ink hover:bg-sage',
          )}
        >
          {status === 'sending' ? 'Sending…' : copy.button}
        </button>
      </div>
      {error && (
        <p role="alert" className={cn('mt-2 text-xs', variant === 'footer' ? 'text-red-300' : 'text-red-600')}>
          {error}
        </p>
      )}
    </form>
  )
}
