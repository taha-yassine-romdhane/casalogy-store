"use client"

import Link from "next/link"
import { ShoppingBag, Search, Menu, X, User, ChevronDown, LogOut, Package, Settings } from "lucide-react"
import { useState, useRef, useEffect } from "react"
import { cn } from "@/lib/utils"
import { useCart } from "@/contexts/cart-context"
import { useRouter } from "next/navigation"
import CartDropdown from "@/components/cart/cart-dropdown"
import { CategoryNavDesktop, CategoryNavMobile } from "./category-nav"

interface LoggedInNavbarProps {
  user: {
    firstName: string
    lastName: string
    email: string
    role?: string
  }
}

export function LoggedInNavbar({ user }: LoggedInNavbarProps) {
  const router = useRouter()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false)
  const { itemCount, isOpen, openCart, closeCart } = useCart()
  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => { document.body.style.overflow = 'unset' }
  }, [isMobileMenuOpen])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsUserDropdownOpen(false)
      }
    }
    if (isUserDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isUserDropdownOpen])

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

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      window.location.href = '/'
    } catch {
      window.location.href = '/'
    }
  }

  const getUserInitials = () =>
    `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()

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
              <button onClick={isSearchOpen ? () => { setIsSearchOpen(false); setSearchQuery("") } : handleSearchOpen} className="p-2 hover:opacity-70 transition-opacity">
                <Search className="w-5 h-5 text-[#282828]" />
              </button>

              {/* User Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                  className="hidden lg:flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="w-8 h-8 bg-[#282828] text-white rounded-full flex items-center justify-center text-sm font-medium">
                    {getUserInitials()}
                  </div>
                  <div className="text-left">
                    <div className="text-sm font-medium text-[#282828]">{user.firstName} {user.lastName}</div>
                    <div className="text-xs text-gray-600 truncate max-w-32">{user.email}</div>
                  </div>
                  <ChevronDown className={cn("w-4 h-4 text-gray-600 transition-transform", isUserDropdownOpen && "rotate-180")} />
                </button>

                {isUserDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-200">
                      <div className="font-medium text-[#282828]">{user.firstName} {user.lastName}</div>
                      <div className="text-sm text-gray-600 truncate">{user.email}</div>
                    </div>
                    <Link href="/profile" className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors" onClick={() => setIsUserDropdownOpen(false)}>
                      <User className="w-4 h-4" /> My Profile
                    </Link>
                    <Link href="/orders" className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors" onClick={() => setIsUserDropdownOpen(false)}>
                      <Package className="w-4 h-4" /> My Orders
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link href="/admin/dashboard" className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors" onClick={() => setIsUserDropdownOpen(false)}>
                        <Settings className="w-4 h-4" /> Admin Dashboard
                      </Link>
                    )}
                    <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors">
                      <LogOut className="w-4 h-4" /> Logout
                    </button>
                  </div>
                )}
              </div>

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

        {/* Search Bar */}
        {isSearchOpen && (
          <div className="border-t border-gray-200 p-4 z-40 bg-white">
            <form onSubmit={handleSearchSubmit} className="relative max-w-2xl mx-auto">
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
                <X className="w-4 h-4 text-gray-400 hover:text-gray-600 transition-colors" />
              </button>
            </form>
            <p className="text-xs text-gray-400 mt-2 text-center">Press Enter to search</p>
          </div>
        )}

        {/* Mobile Menu */}
        <div className={cn(
          "lg:hidden fixed inset-0 bg-white z-50 transform transition-transform duration-300 flex flex-col",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}>
          <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200 flex-shrink-0">
            <span className="text-xl font-bold text-[#282828]">CASALOGY</span>
            <button onClick={() => setIsMobileMenuOpen(false)} className="p-2">
              <X className="w-6 h-6 text-[#282828]" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            {/* User info */}
            <div className="flex items-center gap-3 px-4 py-4 bg-gray-50 border-b border-gray-200">
              <div className="w-10 h-10 bg-[#282828] text-white rounded-full flex items-center justify-center text-sm font-medium flex-shrink-0">
                {getUserInitials()}
              </div>
              <div className="min-w-0">
                <div className="font-medium text-[#282828] truncate">{user.firstName} {user.lastName}</div>
                <div className="text-sm text-gray-600 truncate">{user.email}</div>
              </div>
            </div>

            {/* Top links */}
            <div className="border-b border-gray-200">
              <Link href="/women" className="block px-4 py-3.5 text-[#282828] font-semibold tracking-wide" onClick={handleLinkClick}>WOMEN</Link>
              <Link href="/men" className="block px-4 py-3.5 text-[#282828] font-semibold tracking-wide border-t border-gray-100" onClick={handleLinkClick}>MEN</Link>
              <Link href="/new-arrivals" className="block px-4 py-3.5 text-[#282828] font-semibold tracking-wide border-t border-gray-100" onClick={handleLinkClick}>NEW ARRIVALS</Link>
            </div>

            {/* Dynamic category accordion */}
            <CategoryNavMobile onLinkClick={handleLinkClick} />

            {/* User links */}
            <div className="border-t border-gray-200 divide-y divide-gray-100">
              <Link href="/profile" className="flex items-center gap-3 px-4 py-3.5 text-[#282828]" onClick={handleLinkClick}>
                <User className="w-5 h-5" /> My Profile
              </Link>
              <Link href="/orders" className="flex items-center gap-3 px-4 py-3.5 text-[#282828]" onClick={handleLinkClick}>
                <Package className="w-5 h-5" /> My Orders
              </Link>
              {user.role === 'ADMIN' && (
                <Link href="/admin/dashboard" className="flex items-center gap-3 px-4 py-3.5 text-[#282828]" onClick={handleLinkClick}>
                  <Settings className="w-5 h-5" /> Admin Dashboard
                </Link>
              )}
              <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-3.5 text-red-600 w-full">
                <LogOut className="w-5 h-5" /> Logout
              </button>
            </div>
          </div>
        </div>
      </nav>
    </>
  )
}
