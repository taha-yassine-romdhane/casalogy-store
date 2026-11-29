/**
 * Delivery pricing. The admin sets it in Admin > Shipping; these are the
 * values used until something is saved, and the shared maths for every page.
 * Pure code only: safe to import from client components.
 */

export interface ShippingSettings {
  /** Flat delivery price in TND */
  fee: number
  /** Orders at or above this subtotal ship free. 0 = delivery is never free. */
  freeThreshold: number
}

export const DEFAULT_SHIPPING: ShippingSettings = { fee: 8, freeThreshold: 200 }

/** Accepts whatever is stored and returns safe numbers. */
export function sanitizeShipping(raw: unknown): ShippingSettings {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const number = (input: unknown, fallback: number) => {
    const parsed = typeof input === 'number' ? input : parseFloat(String(input))
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100000 ? Math.round(parsed * 100) / 100 : fallback
  }
  return {
    fee: number(value.fee, DEFAULT_SHIPPING.fee),
    freeThreshold: number(value.freeThreshold, DEFAULT_SHIPPING.freeThreshold),
  }
}

export function isFreeShipping(subtotal: number, settings: ShippingSettings): boolean {
  return settings.fee === 0 || (settings.freeThreshold > 0 && subtotal >= settings.freeThreshold)
}

export function shippingCostFor(subtotal: number, settings: ShippingSettings): number {
  return isFreeShipping(subtotal, settings) ? 0 : settings.fee
}

/** How much more the customer must add to get free delivery; null when that is not possible. */
export function amountToFreeShipping(subtotal: number, settings: ShippingSettings): number | null {
  if (settings.fee === 0 || settings.freeThreshold <= 0 || subtotal >= settings.freeThreshold) return null
  return settings.freeThreshold - subtotal
}

const tnd = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(2))

/** One-line summary for the announcement bar. */
export function shippingBannerText(settings: ShippingSettings): string {
  if (settings.fee === 0) return 'Free shipping across Tunisia'
  if (settings.freeThreshold > 0) return `Free shipping across Tunisia on orders over ${tnd(settings.freeThreshold)} TND`
  return `Delivery across Tunisia for ${tnd(settings.fee)} TND`
}

/** Short line for the trust strip, e.g. "On orders over 200 TND". */
export function freeShippingCondition(settings: ShippingSettings): string {
  if (settings.fee === 0) return 'On every order'
  if (settings.freeThreshold > 0) return `On orders over ${tnd(settings.freeThreshold)} TND`
  return `Flat ${tnd(settings.fee)} TND across Tunisia`
}
