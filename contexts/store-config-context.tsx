"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { DEFAULT_SHIPPING, sanitizeShipping, ShippingSettings } from '@/lib/shipping'
import { Announcement, AnnouncementProduct, sanitizeAnnouncement } from '@/lib/announcement'

interface StoreConfig {
  shipping: ShippingSettings
  /** null until loaded, so the popup never flashes outdated content */
  announcement: Announcement | null
  products: Record<string, AnnouncementProduct>
}

const StoreConfigContext = createContext<StoreConfig>({ shipping: DEFAULT_SHIPPING, announcement: null, products: {} })

/** Loads what the admin configured (delivery pricing, announcement) once per visit. */
export function StoreConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<StoreConfig>({ shipping: DEFAULT_SHIPPING, announcement: null, products: {} })

  useEffect(() => {
    let cancelled = false
    fetch('/api/store-config')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setConfig({
          shipping: sanitizeShipping(data.shipping),
          announcement: sanitizeAnnouncement(data.announcement),
          products: data.products && typeof data.products === 'object' ? data.products : {},
        })
      })
      .catch(() => {
        // Defaults stay in place: the store works without this request
      })
    return () => {
      cancelled = true
    }
  }, [])

  return <StoreConfigContext.Provider value={config}>{children}</StoreConfigContext.Provider>
}

export const useStoreConfig = () => useContext(StoreConfigContext)
export const useShipping = () => useContext(StoreConfigContext).shipping
