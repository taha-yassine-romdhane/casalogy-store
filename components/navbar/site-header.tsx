"use client"

import Link from "next/link"
import { ChevronDown, Heart, LogOut, Menu, Package, Search, Settings, ShoppingBag, User, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { useAuth } from "@/contexts/auth-context"
import { useCart } from "@/contexts/cart-context"
import { useWishlist } from "@/contexts/wishlist-context"
import CartDropdown from "@/components/cart/cart-dropdown"
import { CategoryNavDesktop, CategoryNavMobile } from "./category-nav"
import { shippingBannerText } from "@/lib/shipping"
import { useShipping } from "@/contexts/store-config-context"
import { WhatsAppButton } from "@/components/ui/whatsapp-button"

const PRIMARY_LINKS = [
  { href: "/women", label: "WOMEN" },
  { href: "/men", label: "MEN" },
  { href: "/hijebi-scrubs", label: "HIJEBI" },
  { href: "/new-arrivals", label: "NEW" },
]

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("font-black text-char tracking-[0.08em] leading-9", className)}
      style={{ fontFamily: '"Arial Black", "Segoe UI Black", Arial, Helvetica, sans-serif' }}
    >
      CASALOGY
    </span>
  )
}

/** Announcement bar, main navigation and category row for every storefront page. */
export function SiteHeader() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const { itemCount, isOpen, openCart, closeCart } = useCart()
  const { count: wishlistCount } = useWishlist()
  const shipping = useShipping()

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const searchInputRef = useRef<HTMLInputElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  // Lock page scroll behind the mobile menu
  useEffect(() => {
    // '' (not "unset") hands control back to the stylesheet, which blocks sideways scrolling
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [isMobileMenuOpen])

  useEffect(() => {
    if (!isUserMenuOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setIsUserMenuOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [isUserMenuOpen])

  const closeMobileMenu = () => setIsMobileMenuOpen(false)

  const toggleSearch = () => {
    if (isSearchOpen) {
      setIsSearchOpen(false)
      setSearchQuery("")
    } else {
      setIsSearchOpen(true)
      setTimeout(() => searchInputRef.current?.focus(), 50)
    }
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (q.length < 2) return
    setIsSearchOpen(false)
    setSearchQuery("")
    router.push(`/search?q=${encodeURIComponent(q)}`)
  }

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" })
    } finally {
      window.location.href = "/"
    }
  }

  const initials = user ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase() : ""
  const accountLinks = [
    { href: "/profile", label: "My Profile", icon: User },
    { href: "/orders", label: "My Orders", icon: Package },
    { href: "/wishlist", label: `Wishlist${wishlistCount > 0 ? ` (${wishlistCount})` : ""}`, icon: Heart },
    ...(user?.role === "ADMIN" ? [{ href: "/admin/dashboard", label: "Admin Dashboard", icon: Settings }] : []),
  ]

  return (
    <>
      {/* Announcement bar */}
      <div className="bg-ink text-white text-center py-2 px-4 text-[11px] leading-[16.5px] tracking-[0.025em]">
        <p>{shippingBannerText(shipping)}</p>
      </div>

      <nav className="sticky top-0 z-50 bg-paper/95 backdrop-blur-lg border-b border-line">
        <div className="max-w-[1920px] mx-auto">
          <div className="flex items-center h-[72px] px-4 lg:px-8">
            {/* Left: menu button (mobile) or audience links (desktop) */}
            <div className="flex min-w-0 items-center flex-1">
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5 text-char" />
              </button>
              <div className="hidden lg:flex items-center gap-8">
                {PRIMARY_LINKS.map((link) => (
                  <Link key={link.href} href={link.href} className="text-char font-medium hover:opacity-70 transition-opacity">
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>

            <Link href="/" aria-label="Casalogy home" className="flex items-center">
              <Logo className="text-xl min-[380px]:text-2xl lg:text-3xl" />
            </Link>

            {/* Right: search, account, bag */}
            <div className="flex min-w-0 items-center justify-end flex-1 gap-0 min-[380px]:gap-1 lg:gap-4">
              <button onClick={toggleSearch} className="p-2 hover:opacity-70 transition-opacity" aria-label="Search">
                <Search className="w-5 h-5 text-char" />
              </button>

              {isLoading ? (
                <div className="hidden lg:block w-36 h-9 rounded-full bg-mist animate-pulse" />
              ) : user ? (
                <div className="relative hidden lg:block" ref={userMenuRef}>
                  <button
                    onClick={() => setIsUserMenuOpen((open) => !open)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-mist transition-colors"
                    aria-expanded={isUserMenuOpen}
                  >
                    <span className="w-8 h-8 bg-char text-white rounded-full flex items-center justify-center text-sm font-medium">
                      {initials}
                    </span>
                    <span className="text-left">
                      <span className="block text-sm font-medium text-char leading-5">
                        {user.firstName} {user.lastName}
                      </span>
                      <span className="block text-xs text-muted truncate max-w-32 leading-4">{user.email}</span>
                    </span>
                    <ChevronDown className={cn("w-4 h-4 text-muted transition-transform", isUserMenuOpen && "rotate-180")} />
                  </button>

                  {isUserMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl shadow-lg border border-line py-2 z-50">
                      <div className="px-4 py-2 border-b border-line">
                        <div className="font-medium text-char">
                          {user.firstName} {user.lastName}
                        </div>
                        <div className="text-sm text-muted truncate">{user.email}</div>
                      </div>
                      {accountLinks.map(({ href, label, icon: Icon }) => (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2 text-sm text-char hover:bg-mist transition-colors"
                        >
                          <Icon className="w-4 h-4" /> {label}
                        </Link>
                      ))}
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors border-t border-line mt-1"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Link href="/login" className="hidden lg:flex items-center px-4 py-2 text-char font-medium hover:opacity-70 transition-opacity">
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="hidden lg:flex items-center px-4 py-2 bg-char text-white text-sm font-medium rounded-full hover:bg-ink transition-colors"
                  >
                    Sign Up
                  </Link>
                </>
              )}

              <Link
                href={user ? "/profile" : "/login"}
                className="lg:hidden p-2 hover:opacity-70 transition-opacity"
                aria-label={user ? "My account" : "Login"}
              >
                <User className="w-5 h-5 text-char" />
              </Link>

              <div className="relative">
                <button onClick={openCart} data-cart-button className="relative p-2 hover:opacity-70 transition-opacity" aria-label="Open bag">
                  <ShoppingBag className="w-5 h-5 text-char" />
                  {itemCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-char text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                      {itemCount > 99 ? "99+" : itemCount}
                    </span>
                  )}
                </button>
                <CartDropdown isOpen={isOpen} onClose={closeCart} />
              </div>
            </div>
          </div>

          <CategoryNavDesktop />
        </div>

        {isSearchOpen && (
          <div className="absolute top-full left-0 right-0 bg-paper border-b border-line shadow-lg p-4 z-40">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search for scrubs, lab coats, colors…"
                  className="w-full pl-11 pr-10 py-3 bg-white border border-line rounded-full text-sm focus:outline-none focus:border-ink transition-colors"
                />
                <button type="button" onClick={toggleSearch} className="absolute right-3 top-1/2 -translate-y-1/2" aria-label="Close search">
                  <X className="w-5 h-5 text-muted hover:text-char transition-colors" />
                </button>
              </div>
              <p className="text-xs text-muted mt-2 text-center">Press Enter to search</p>
            </form>
          </div>
        )}
      </nav>

      {/* Mobile menu: outside <nav> so the header's blur does not trap the fixed panel */}
      <div className={cn("lg:hidden fixed inset-0 z-[60] overflow-hidden", !isMobileMenuOpen && "pointer-events-none")} aria-hidden={!isMobileMenuOpen}>
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={closeMobileMenu}
          className={cn("absolute inset-0 bg-ink/50 transition-opacity duration-300", isMobileMenuOpen ? "opacity-100" : "opacity-0")}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[88%] max-w-[380px] flex-col bg-paper shadow-2xl transition-transform duration-300",
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-[72px] flex-shrink-0 items-center justify-between border-b border-line px-5">
            <Logo className="text-[22px]" />
            <button onClick={closeMobileMenu} className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full active:bg-mist" aria-label="Close menu">
              <X className="h-5 w-5 text-char" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
            {/* Search */}
            <form onSubmit={(e) => { handleSearchSubmit(e); closeMobileMenu() }} className="relative mt-5">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <label htmlFor="mobile-menu-search" className="sr-only">Search products</label>
              <input
                id="mobile-menu-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scrubs, lab coats…"
                className="h-12 w-full rounded-full border border-field bg-white pl-11 pr-4 text-sm text-ink placeholder:text-[#a1a7a2] focus:border-ink focus:outline-none"
              />
            </form>

            {/* Shop by */}
            <p className="mt-7 text-xs uppercase tracking-[0.16em] text-moss">Shop</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[...PRIMARY_LINKS, { href: "/shop", label: "ALL PRODUCTS" }, { href: "/lab-coats", label: "LAB COATS" }].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMobileMenu}
                  className="flex h-12 items-center justify-center rounded-xl bg-mist px-3 text-center text-[13px] tracking-[0.06em] text-ink active:bg-mint"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Categories */}
            <p className="mt-7 text-xs uppercase tracking-[0.16em] text-moss">Categories</p>
            <div className="mt-1">
              <CategoryNavMobile onLinkClick={closeMobileMenu} />
            </div>

            {/* Help */}
            <p className="mt-7 text-xs uppercase tracking-[0.16em] text-moss">Help</p>
            <ul className="mt-1 divide-y divide-line">
              {[
                { href: "/size-guide", label: "Size guide" },
                { href: "/shipping", label: "Shipping & returns" },
                { href: "/contact", label: "Contact us" },
                { href: "/faq", label: "FAQ" },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={closeMobileMenu} className="flex min-h-12 items-center py-3 text-base text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Account */}
            <p className="mt-7 text-xs uppercase tracking-[0.16em] text-moss">Account</p>
            {user ? (
              <div className="mt-3">
                <div className="flex items-center gap-3 rounded-2xl border border-[#cae1d6] bg-[#edf7f2] p-3">
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-pine text-sm text-white">
                    {initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm text-ink">
                      {user.firstName} {user.lastName}
                    </span>
                    <span className="block truncate text-xs text-muted">{user.email}</span>
                  </span>
                </div>
                <ul className="mt-1 divide-y divide-line">
                  {accountLinks.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <Link href={href} onClick={closeMobileMenu} className="flex min-h-12 items-center gap-3 py-3 text-base text-ink">
                        <Icon className="h-5 w-5 text-muted" /> {label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <button onClick={handleLogout} className="flex min-h-12 w-full items-center gap-3 py-3 text-base text-[#a52b35]">
                      <LogOut className="h-5 w-5" /> Sign out
                    </button>
                  </li>
                </ul>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <Link
                  href="/signup"
                  onClick={closeMobileMenu}
                  className="flex h-12 w-full items-center justify-center rounded-full bg-ink text-sm text-white active:bg-char"
                >
                  Create free account
                </Link>
                <Link
                  href="/login"
                  onClick={closeMobileMenu}
                  className="flex h-12 w-full items-center justify-center rounded-full border border-field bg-white text-sm text-ink"
                >
                  Login
                </Link>
                <Link href="/wishlist" onClick={closeMobileMenu} className="flex min-h-12 items-center gap-3 py-3 text-base text-ink">
                  <Heart className="h-5 w-5 text-muted" /> Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ""}
                </Link>
              </div>
            )}
          </div>

          <div className="flex-shrink-0 border-t border-line p-4">
            <WhatsAppButton message="Hello Casalogy! I have a question." className="w-full">
              Need help? Chat on WhatsApp
            </WhatsAppButton>
          </div>
        </div>
      </div>
    </>
  )
}
