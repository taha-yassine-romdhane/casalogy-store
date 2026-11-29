import type { Metadata } from 'next'
import { WifiOff } from 'lucide-react'

export const metadata: Metadata = { title: 'You are offline | Casalogy', robots: { index: false } }

/** Shown by the service worker when a page is opened without a connection. */
export default function OfflinePage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-paper px-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e6f0ec]">
          <WifiOff className="h-6 w-6 text-pine" />
        </span>
        <h1 className="mt-6 text-3xl font-normal tracking-[-0.04em] text-ink">You are offline</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Casalogy needs an internet connection to show products, prices and your bag. Check your connection and try again.
        </p>
        {/* A plain link: reloading works even if the app's scripts could not load */}
        <a href="/" className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-ink px-7 text-sm text-white">
          Try again
        </a>
      </div>
    </div>
  )
}
