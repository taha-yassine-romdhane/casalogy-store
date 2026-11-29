import { Prisma } from '@prisma/client'

/**
 * Stock handling for orders.
 *
 * Stock is taken out of inventory when the customer places the order and put
 * back when the order is cancelled or returned. Every change is recorded as a
 * StockMovement whose `reference` is the order id, which is also how we know
 * whether an order currently holds stock.
 */

type Tx = Prisma.TransactionClient

export interface StockLine {
  variantId: string | null
  quantity: number
  /** Pre-order lines are sold without stock, so they never touch inventory. */
  isPreOrder?: boolean
}

/** Statuses in which an order should not be holding any stock. */
export const RELEASED_STATUSES = ['CANCELLED', 'RETURNED']

export class InsufficientStockError extends Error {
  constructor(
    public variantId: string,
    public variantLabel: string,
    public available: number,
    public requested: number,
  ) {
    super(`Insufficient stock for ${variantLabel}. Available: ${available}, requested: ${requested}`)
    this.name = 'InsufficientStockError'
  }
}

/** Sum quantities per variant: the same variant can appear on several lines. */
function totalsByVariant(lines: StockLine[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const line of lines) {
    if (!line.variantId || line.isPreOrder) continue
    totals.set(line.variantId, (totals.get(line.variantId) ?? 0) + line.quantity)
  }
  return totals
}

/**
 * Take the order's items out of stock. Throws InsufficientStockError (rolling
 * back the surrounding transaction) if any variant does not have enough.
 */
export async function deductOrderStock(tx: Tx, orderId: string, lines: StockLine[], reason: string) {
  for (const [variantId, quantity] of totalsByVariant(lines)) {
    // Conditional update so two simultaneous orders cannot both take the last piece.
    const result = await tx.productVariant.updateMany({
      where: { id: variantId, quantity: { gte: quantity } },
      data: { quantity: { decrement: quantity } },
    })

    if (result.count === 0) {
      const variant = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { quantity: true, color: { select: { colorName: true } }, size: { select: { name: true } } },
      })
      const label = variant ? `${variant.color?.colorName ?? 'Unknown'} - ${variant.size?.name ?? 'Unknown'}` : 'this item'
      throw new InsufficientStockError(variantId, label, variant?.quantity ?? 0, quantity)
    }

    await tx.stockMovement.create({
      data: { variantId, type: 'OUT', quantity, reason, reference: orderId },
    })
  }
}

/** Put the order's items back in stock. */
export async function restoreOrderStock(tx: Tx, orderId: string, lines: StockLine[], reason: string) {
  for (const [variantId, quantity] of totalsByVariant(lines)) {
    await tx.productVariant.update({
      where: { id: variantId },
      data: { quantity: { increment: quantity } },
    })
    await tx.stockMovement.create({
      data: { variantId, type: 'RETURN', quantity, reason, reference: orderId },
    })
  }
}

/**
 * Whether the order currently holds stock.
 *
 * Orders created since stock is deducted at checkout have movements to go by.
 * Older orders have none: for those, stock was deducted when the admin
 * confirmed them, so anything past PENDING (and not released) holds stock.
 */
export async function orderHoldsStock(tx: Tx, orderId: string, currentStatus: string): Promise<boolean> {
  const movements = await tx.stockMovement.findMany({
    where: { reference: orderId, type: { in: ['OUT', 'RETURN'] } },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { type: true },
  })

  if (movements.length > 0) return movements[0].type === 'OUT'
  return currentStatus !== 'PENDING' && !RELEASED_STATUSES.includes(currentStatus)
}
