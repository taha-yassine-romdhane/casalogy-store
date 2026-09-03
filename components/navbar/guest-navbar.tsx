"use client"

import Link from "next/link"
import { ShoppingBag, Search, Menu, X, User } from "lucide-react"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { useCart } from "@/contexts/cart-context"
import CartDropdown from "@/components/cart/cart-dropdown"
import { CategoryNavDesktop, CategoryNavMobile } from "./category-nav"

export function GuestNavbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const searchInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const { itemCount, isOpen, openCart, closeCart } = useCart()

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => { document.body.style.overflow = 'unset' }
  }, [isMobileMenuOpen])

  const handleLinkClick = () => setIsMobileMenuOpen(false)

  const handleSearchOpen = () => {
    setIsSearchOpen(true)
    setTimeout(() => searchInputRef.current?.focus(), 50)
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (q.length >= 2) {
      setIsSearchOpen(false)
      setSearchQuery("")
      router.push(`/search?q=${encodeURIComponent(q)}`)
    }
  }

  return (
    <>
      {/* Top Banner */}
      <div className="bg-[#282828] text-white text-center py-2 text-sm">
        <p>Free Shipping on Orders Over 200 TND</p>
      </div>

      <nav className="sticky top-0 z-50 bg-white border-b border-gray-200">
        <div className="max-w-[1920px] mx-auto">
          {/* Main bar */}
          <div className="flex items-center justify-between h-[72px] px-4 lg:px-8">
            {/* Left */}
            <div className="flex items-center flex-1">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 -ml-2"
              >
                <Menu className="w-6 h-6 text-[#282828]" />
              </button>
              <div className="hidden lg:flex items-center space-x-8">
                <Link href="/women" className="text-[#282828] font-medium hover:opacity-70 transition-opacity">WOMEN</Link>
                <Link href="/men" className="text-[#282828] font-medium hover:opacity-70 transition-opacity">MEN</Link>
                <Link href="/hijebi-scrubs" className="text-[#282828] font-medium hover:opacity-70 transition-opacity">HIJEBI</Link>
                <Link href="/new-arrivals" className="text-[#282828] font-medium hover:opacity-70 transition-opacity">NEW</Link>
              </div>
            </div>

            {/* Center Logo */}
            <Link href="/" className="flex items-center">
              <span className="text-3xl font-black text-[#282828] tracking-wide" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' }}>
                CASALOGY
              </span>
            </Link>

            {/* Right */}
            <div className="flex items-center justify-end flex-1 space-x-4">
              <button onClick={isSearchOpen ? () => setIsSearchOpen(false) : handleSearchOpen} className="p-2 hover:opacity-70 transition-opacity">
                <Search className="w-5 h-5 text-[#282828]" />
              </button>
              <Link href="/login" className="hidden lg:flex items-center px-4 py-2 text-[#282828] font-medium hover:opacity-70 transition-opacity">
                Login
              </Link>
              <Link href="/signup" className="hidden lg:flex items-center px-4 py-2 bg-[#282828] text-white text-sm font-medium rounded-full hover:bg-gray-800 transition-colors">
                Sign Up
              </Link>
              <div className="relative">
                <button onClick={openCart} data-cart-button className="relative p-2 hover:opacity-70 transition-opacity">
                  <ShoppingBag className="w-5 h-5 text-[#282828]" />
                  {itemCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#282828] text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                      {itemCount > 99 ? '99+' : itemCount}
                    </span>
                  )}
                </button>
                <CartDropdown isOpen={isOpen} onClose={closeCart} />
              </div>
            </div>
          </div>

          {/* Desktop secondary nav with dropdowns */}
          <CategoryNavDesktop />
        </div>

        {/* Search Overlay */}
        {isSearchOpen && (
          <div className="absolute top-full left-0 right-0 bg-white border-b shadow-lg p-4 z-40">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search for scrubs, lab coats, colors…"
                  className="w-full pl-11 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#282828] focus:bg-white transition-all"
                />
                <button type="button" onClick={() => { setIsSearchOpen(false); setSearchQuery("") }} className="absolute right-3 top-1/2 -translate-y-1/2">
                  <X className="w-5 h-5 text-gray-400 hover:text-gray-600 transition-colors" />
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2 text-center">Press Enter to search</p>
            </form>
          </div>
        )}

        {/* Mobile Menu */}
        <div className={cn(
          "lg:hidden fixed inset-0 bg-white z-50 transform transition-transform duration-300 flex flex-col",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}>
          <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200 flex-shrink-0">
            <span className="text-xl font-bold text-[#282828]">Menu</span>
            <button onClick={() => setIsMobileMenuOpen(false)} className="p-2">
              <X className="w-6 h-6 text-[#282828]" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            {/* Top links */}
            <div className="border-b border-gray-200">
              <Link href="/women" className="block px-4 py-3.5 text-[#282828] font-semibold tracking-wide" onClick={handleLinkClick}>WOMEN</Link>
              <Link href="/men" className="block px-4 py-3.5 text-[#282828] font-semibold tracking-wide border-t border-gray-100" onClick={handleLinkClick}>MEN</Link>
              <Link href="/new-arrivals" className="block px-4 py-3.5 text-[#282828] font-semibold tracking-wide border-t border-gray-100" onClick={handleLinkClick}>NEW ARRIVALS</Link>
            </div>

            {/* Dynamic category accordion */}
            <CategoryNavMobile onLinkClick={handleLinkClick} />

            {/* Account section */}
            <div className="border-t border-gray-200 p-4 space-y-3">
              <Link
                href="/login"
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-[#282828] hover:bg-gray-50 transition-colors"
                onClick={handleLinkClick}
              >
                <User className="w-5 h-5" />
                <span className="font-medium">Login</span>
              </Link>
              <Link
                href="/signup"
                className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-[#282828] text-white rounded-xl font-semibold text-sm hover:bg-gray-800 transition-colors"
                onClick={handleLinkClick}
              >
                <User className="w-4 h-4" />
                Create Free Account
              </Link>
              <p className="text-center text-xs text-gray-400">
                15% off for medical students 🎓
              </p>
            </div>
          </div>
        </div>
      </nav>
    </>
  )
}
