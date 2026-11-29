import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { deductOrderStock, restoreOrderStock, orderHoldsStock, InsufficientStockError, RELEASED_STATUSES } from '@/lib/stock'


// PUT /api/admin/orders/[id] - Update order status
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await request.json()
    const { status, paymentStatus } = body

    const validStatuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED']
    const validPaymentStatuses = ['PENDING', 'PAID', 'FAILED', 'REFUNDED']
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json({ error: `Invalid order status: ${status}` }, { status: 400 })
    }
    if (paymentStatus && !validPaymentStatuses.includes(paymentStatus)) {
      return NextResponse.json({ error: `Invalid payment status: ${paymentStatus}` }, { status: 400 })
    }

    // Get current order to check status change
    const currentOrder = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            variant: true
          }
        }
      }
    })

    if (!currentOrder) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      )
    }

    // Stock is taken when the order is placed and given back when it is
    // cancelled or returned. Re-opening a cancelled order takes it again.
    let updatedOrder
    try {
      updatedOrder = await prisma.$transaction(async (tx) => {
        if (status && status !== currentOrder.status) {
          const holdsStock = await orderHoldsStock(tx, id, currentOrder.status)
          const shouldHold = !RELEASED_STATUSES.includes(status)

          if (holdsStock && !shouldHold) {
            await restoreOrderStock(tx, id, currentOrder.items, `Order ${currentOrder.orderNumber} ${status.toLowerCase()}`)
          } else if (!holdsStock && shouldHold) {
            await deductOrderStock(tx, id, currentOrder.items, `Order ${currentOrder.orderNumber} ${status.toLowerCase()}`)
          }
        }

        return tx.order.update({
          where: { id },
          data: {
            ...(status && { status }),
            ...(paymentStatus && { paymentStatus }),
            updatedAt: new Date()
          },
      include: {
        user: true,
        address: true,
        promoCode: {
          select: {
            id: true,
            code: true,
            discountType: true,
            discountValue: true
          }
        },
        items: {
          include: {
            product: {
              include: {
                images: {
                  orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }],
                  take: 1
                }
              }
            },
            variant: {
              include: {
                color: true,
                size: true
              }
            }
          }
        }
      }
        })
      })
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        return NextResponse.json(
          {
            error: `Insufficient stock for ${error.variantLabel}. Available: ${error.available}, Required: ${error.requested}`,
            variantId: error.variantId
          },
          { status: 400 }
        )
      }
      throw error
    }

    return NextResponse.json(updatedOrder)
  } catch (error) {
    console.error('Error updating order:', error)
    return NextResponse.json(
      { error: 'Failed to update order' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/orders/[id] - Delete order
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    // Check if order exists
    const existingOrder = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true
      }
    })

    if (!existingOrder) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      )
    }

    // Delete order (cascade will handle order items). An order that was never
    // delivered still holds its stock, so give it back first.
    await prisma.$transaction(async (tx) => {
      if (existingOrder.status !== 'DELIVERED' && (await orderHoldsStock(tx, id, existingOrder.status))) {
        await restoreOrderStock(tx, id, existingOrder.items, `Order ${existingOrder.orderNumber} deleted`)
      }
      await tx.order.delete({ where: { id } })
    })

    return NextResponse.json({ message: 'Order deleted successfully' })
  } catch (error) {
    console.error('Error deleting order:', error)
    return NextResponse.json(
      { error: 'Failed to delete order' },
      { status: 500 }
    )
  }
}