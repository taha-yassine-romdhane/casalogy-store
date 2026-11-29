/** Delivery pricing shown in the cart and at checkout. One place, so every page agrees. */
export const SHIPPING_FEE = 8
export const FREE_SHIPPING_THRESHOLD = 200

export function shippingEstimate(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE
}
