import { NextRequest, NextResponse } from 'next/server'
import { OrderItem } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { verifyTokenEdge } from '@/lib/auth'
import { deductOrderStock, InsufficientStockError } from '@/lib/stock'
import { shippingCostFor } from '@/lib/shipping'
import { getShippingSettings } from '@/lib/store-config'


// POST /api/orders - Create new order
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      orderNumber,
      email,
      firstName,
      lastName,
      phone,
      address,
      city,
      governorate,
      items,
      subtotal,
      discountAmount,
      promoCodeId,
      promoCodeUsed,
      notes,
      saveAddress
    } = body

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Order has no items' }, { status: 400 })
    }
    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return NextResponse.json({ error: 'Invalid item quantity', productId: item.productId }, { status: 400 })
      }
    }

    // Verify all products exist and can be ordered right now
    const productIds = items.map((item: OrderItem) => item.productId)
    const uniqueProductIds = [...new Set(productIds)] as string[]
    const existingProducts = await prisma.product.findMany({
      where: { id: { in: uniqueProductIds } },
      select: { id: true, name: true, isActive: true, dropAt: true, isPreOrder: true, costPrice: true }
    })

    if (existingProducts.length !== uniqueProductIds.length) {
      const foundIds = existingProducts.map(p => p.id)
      const missingIds = uniqueProductIds.filter(id => !foundIds.includes(id))
      return NextResponse.json(
        { error: 'Some products not found', missingProductIds: missingIds },
        { status: 400 }
      )
    }

    const productsById = new Map(existingProducts.map(p => [p.id, p]))
    const now = new Date()

    for (const product of existingProducts) {
      if (!product.isActive) {
        return NextResponse.json(
          { error: `${product.name} is no longer available`, productId: product.id },
          { status: 400 }
        )
      }
      // Drop countdown: visible on the site, but not orderable before the drop date
      if (product.dropAt && product.dropAt > now) {
        return NextResponse.json(
          {
            error: `${product.name} is not available yet. It drops on ${product.dropAt.toISOString()}`,
            productId: product.id,
            dropAt: product.dropAt
          },
          { status: 400 }
        )
      }
    }

    // Validate the variants. Stock itself is checked and deducted inside the
    // transaction below, so two customers cannot both buy the last piece.
    const variantIds = [...new Set(items.map((item: OrderItem) => item.variantId).filter(Boolean))] as string[]
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: { id: true, productId: true, isActive: true }
    })
    const variantsById = new Map(variants.map(v => [v.id, v]))

    for (const item of items) {
      if (!item.variantId) continue
      const variant = variantsById.get(item.variantId)
      if (!variant || variant.productId !== item.productId) {
        return NextResponse.json(
          { error: 'Product variant not found for item', productId: item.productId, variantId: item.variantId },
          { status: 400 }
        )
      }
      if (!variant.isActive) {
        return NextResponse.json(
          { error: 'Product variant is not active', productId: item.productId, variantId: item.variantId },
          { status: 400 }
        )
      }
    }

    // Pre-order is decided by the product, never by the client
    const orderLines = items.map((item: any) => ({
      productId: item.productId as string,
      variantId: (item.variantId || null) as string | null,
      quantity: item.quantity as number,
      price: item.price,
      colorName: item.colorName || null,
      sizeName: item.sizeName || null,
      customization: item.customization || null,
      isPreOrder: productsById.get(item.productId)?.isPreOrder ?? false,
      // Snapshot of the cost, so later cost changes do not rewrite past profit
      costPrice: productsById.get(item.productId)?.costPrice ?? null
    }))

    // Delivery is priced here from the admin settings, never taken from the browser.
    // The order total is what the customer pays on delivery: products - discount + delivery.
    const productsTotal = Number(subtotal) || 0
    const discount = Math.min(Math.max(Number(discountAmount) || 0, 0), productsTotal)
    const deliveryCost = shippingCostFor(productsTotal, await getShippingSettings())
    const orderTotal = Math.round((productsTotal - discount + deliveryCost) * 100) / 100

    // Create or find user
    let user;
    if (email) {
      user = await prisma.user.findUnique({
        where: { email: email }
      })
    }

    if (!user) {
      // Create guest user (with or without email)
      user = await prisma.user.create({
        data: {
          email: email || null,
          password: 'guest_account', // This should be hashed in production
          firstName,
          lastName,
          phone,
          address: `${address}, ${city}, ${governorate}`,
          region: governorate,
          role: 'CLIENT'
        }
      })
    }

    // Create address
    const shippingAddress = await prisma.address.create({
      data: {
        userId: user.id,
        firstName,
        lastName,
        phone,
        address: `${address}, ${city}, ${governorate}`,
        region: governorate,
        // Unticking "Save this address" keeps it on the order only
        isDefault: saveAddress !== false
      }
    })

    // Create the order and take its items out of stock together: if any item
    // is short, nothing is saved.
    const userId = user.id
    let order
    try {
      order = await prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            orderNumber,
            userId,
            addressId: shippingAddress.id,
            subtotal: productsTotal,
            shippingCost: deliveryCost,
            discountAmount: discount,
            total: orderTotal,
            status: 'PENDING',
            paymentStatus: 'PENDING',
            paymentMethod: 'CASH_ON_DELIVERY',
            promoCodeId: promoCodeId || null,
            promoCodeUsed: promoCodeUsed || null,
            notes: typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 500) : null,
            items: { create: orderLines }
          },
          include: {
            items: { omit: { costPrice: true } },
            user: true,
            address: true
          }
        })

        await deductOrderStock(tx, created.id, orderLines, `Order ${orderNumber} placed`)

        if (promoCodeId) {
          await tx.promoCode.update({
            where: { id: promoCodeId },
            data: { usageCount: { increment: 1 } }
          })
        }

        return created
      })
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        return NextResponse.json(
          {
            error: 'Insufficient stock available',
            variantId: error.variantId,
            variant: error.variantLabel,
            available: error.available,
            requested: error.requested
          },
          { status: 400 }
        )
      }
      throw error
    }

    return NextResponse.json(order)
  } catch (error) {
    console.error('Error creating order:', error)
    console.error('Error details:', error)
    return NextResponse.json(
      { 
        error: 'Failed to create order',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// GET /api/orders - Get all orders (admin only)
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const payload = await verifyTokenEdge(token)
    if (!payload || payload.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const orders = await prisma.order.findMany({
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
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json(orders)
  } catch (error) {
    console.error('Error fetching orders:', error)
    return NextResponse.json(
      { error: 'Failed to fetch orders' },
      { status: 500 }
    )
  }
}