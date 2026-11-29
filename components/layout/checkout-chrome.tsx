import Link from 'next/link'
import { ArrowLeft, ShieldCheck } from 'lucide-react'

/** Minimal header for checkout: fewer ways to wander off before ordering. */
export function CheckoutHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-[76px] max-w-[1240px] items-center px-4 lg:px-6">
        <div className="flex flex-1 items-center">
          <Link href="/cart" className="flex items-center gap-3 text-sm text-ink hover:opacity-70 transition-opacity">
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline">Back to cart</span>
          </Link>
        </div>
        <Link href="/" aria-label="Casalogy home" className="text-[25px] font-black tracking-[0.08em] text-ink sm:text-[28px]" style={{ fontFamily: '"Arial Black", "Segoe UI Black", Arial, Helvetica, sans-serif' }}>
          CASALOGY
        </Link>
        <div className="flex flex-1 items-center justify-end gap-2 text-xs text-muted">
          <ShieldCheck className="h-5 w-5 text-pine" />
          <span className="hidden sm:inline">Secure checkout</span>
        </div>
      </div>
    </header>
  )
}

export function CheckoutFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-3 px-4 py-7 text-xs text-muted sm:flex-row sm:justify-between lg:px-6">
        <p>© {new Date().getFullYear()} Casalogy Tunisia</p>
        <p className="flex items-center gap-2 text-ink">
          <ShieldCheck className="h-4 w-4 text-pine" /> Secure checkout
        </p>
        <div className="flex gap-5">
          <Link href="/privacy" className="hover:text-ink transition-colors">Privacy</Link>
          <Link href="/terms" className="hover:text-ink transition-colors">Terms</Link>
          <Link href="/contact" className="hover:text-ink transition-colors">Need help?</Link>
        </div>
      </div>
    </footer>
  )
}
