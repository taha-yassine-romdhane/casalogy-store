/**
 * How a product can currently be bought. Shared by the storefront cards, the
 * product page and the quick-add popup so they always agree.
 */

/** Remaining stock is only shown to the customer at or below this many pieces. */
export const LOW_STOCK_LIMIT = 5

/** Most pieces of one size a customer can put in a single order line. */
export const MAX_ORDER_QTY = 10

export type Availability = 'drop' | 'preorder' | 'soldout' | 'available'

export interface AvailabilityInfo {
  totalStock?: number
  dropAt?: string | Date | null
  isPreOrder?: boolean
}

/** True while the product's drop date is still in the future. */
export function isDropPending(dropAt?: string | Date | null, now: number = Date.now()): boolean {
  if (!dropAt) return false
  const time = new Date(dropAt).getTime()
  return !Number.isNaN(time) && time > now
}

export function getAvailability(product: AvailabilityInfo, now: number = Date.now()): Availability {
  if (isDropPending(product.dropAt, now)) return 'drop'
  if (product.isPreOrder) return 'preorder'
  if (product.totalStock !== undefined && product.totalStock <= 0) return 'soldout'
  return 'available'
}
