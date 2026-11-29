"use client"

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'

/**
 * Wishlist kept in this browser. Every heart on the site reads and writes it,
 * and /wishlist shows it.
 */

const STORAGE_KEY = 'wishlist'

interface WishlistContextType {
  ids: string[]
  has: (productId: string) => boolean
  toggle: (productId: string) => void
  count: number
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined)

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
      if (Array.isArray(saved)) setIds(saved.filter((id) => typeof id === 'string'))
    } catch {
      // A corrupted entry just means an empty wishlist
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
    } catch {
      // Storage can be unavailable (private mode); the wishlist then lasts for this visit only
    }
  }, [ids, loaded])

  const has = useCallback((productId: string) => ids.includes(productId), [ids])
  const toggle = useCallback(
    (productId: string) =>
      setIds((prev) => (prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId])),
    [],
  )

  return (
    <WishlistContext.Provider value={{ ids, has, toggle, count: ids.length }}>{children}</WishlistContext.Provider>
  )
}

export function useWishlist() {
  const context = useContext(WishlistContext)
  if (!context) throw new Error('useWishlist must be used within a WishlistProvider')
  return context
}
