"use client"

import { usePathname } from 'next/navigation'
import { SiteHeader } from '@/components/navbar/site-header'
import { SiteFooter } from '@/components/layout/site-footer'
import { CheckoutFooter, CheckoutHeader } from '@/components/layout/checkout-chrome'
import { Toaster } from '@/components/ui/toaster'
import { WelcomePopup } from '@/components/home/welcome-popup'
import { OverflowDebug } from '@/components/ui/overflow-debug'

interface ConditionalLayoutProps {
  children: React.ReactNode
}

export function ConditionalLayout({ children }: ConditionalLayoutProps) {
  const pathname = usePathname()

  // Admin has its own shell
  if (pathname.startsWith('/admin')) {
    return <>{children}</>
  }

  // Checkout: minimal header and footer so nothing distracts from ordering
  if (pathname === '/checkout') {
    return (
      <div className="flex min-h-screen flex-col bg-[#f5f5f3]">
        <CheckoutHeader />
        <main className="flex-1">{children}</main>
        <CheckoutFooter />
        <Toaster />
      </div>
    )
  }

  return (
    <>
      <SiteHeader />
      <main className="page-clip min-h-screen">{children}</main>
      <div className="page-clip">
        <SiteFooter />
      </div>
      <Toaster />
      <OverflowDebug />
      {/* Announcement shown once per visitor, on whichever page they land */}
      {!['/login', '/signup', '/cart'].includes(pathname) && <WelcomePopup />}
    </>
  )
}
