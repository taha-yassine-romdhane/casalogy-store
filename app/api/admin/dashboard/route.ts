import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

/** Prisma Decimal (or null) -> plain JS number. */
const toNumber = (value: unknown): number => (value == null ? 0 : Number(value))

export async function GET() {
  try {
    const now = new Date()
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)

    const thisMonth = { createdAt: { gte: currentMonthStart } }
    const lastMonth = { createdAt: { gte: lastMonthStart, lt: currentMonthStart } }

    const [
      totalProducts,
      totalUsers,
      totalOrders,
      revenueResult,
      pendingStudentVerifications,
      pendingOrders,
      unreadMessages,
      recentMessages,
      recentOrders,
      currentMonthProducts,
      lastMonthProducts,
      currentMonthUsers,
      lastMonthUsers,
      currentMonthOrders,
      lastMonthOrders,
      currentMonthRevenue,
      lastMonthRevenue,
      outOfStockProducts,
      lowStockVariants,
      productsWithoutCost,
    ] = await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.user.count({ where: { role: 'CLIENT' } }),
      prisma.order.count(),
      prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: 'PAID' } }),
      prisma.user.count({ where: { isStudent: true, studentVerified: false } }),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.contactMessage.count({ where: { isRead: false } }),
      prisma.contactMessage.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, subject: true, createdAt: true, isRead: true },
      }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          createdAt: true,
          user: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.product.count({ where: { isActive: true, ...thisMonth } }),
      prisma.product.count({ where: { isActive: true, ...lastMonth } }),
      prisma.user.count({ where: { role: 'CLIENT', ...thisMonth } }),
      prisma.user.count({ where: { role: 'CLIENT', ...lastMonth } }),
      prisma.order.count({ where: thisMonth }),
      prisma.order.count({ where: lastMonth }),
      prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: 'PAID', ...thisMonth } }),
      prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: 'PAID', ...lastMonth } }),
      // Stock and margin health
      prisma.product.count({ where: { isActive: true, isPreOrder: false, variants: { none: { quantity: { gt: 0 } } } } }),
      prisma.productVariant.count({ where: { isActive: true, quantity: { gt: 0, lte: 5 }, product: { isActive: true } } }),
      prisma.product.count({ where: { isActive: true, costPrice: null } }),
    ])

    const recentActivity = [
      ...recentMessages.map((m) => ({
        id: `message-${m.id}`,
        kind: 'message' as const,
        title: `New message from ${m.name}`,
        detail: m.subject,
        time: m.createdAt.toISOString(),
        href: '/admin/messages',
        highlight: !m.isRead,
      })),
      ...recentOrders.map((o) => ({
        id: `order-${o.id}`,
        kind: 'order' as const,
        title: `Order #${o.orderNumber} from ${o.user.firstName} ${o.user.lastName}`.trim(),
        detail: `${toNumber(o.total).toFixed(2)} TND · ${o.status.toLowerCase()}`,
        time: o.createdAt.toISOString(),
        href: '/admin/orders',
        highlight: o.status === 'PENDING',
      })),
    ]
      .sort((a, b) => (a.time < b.time ? 1 : -1))
      .slice(0, 8)

    return NextResponse.json({
      totalProducts,
      totalUsers,
      totalOrders,
      revenue: toNumber(revenueResult._sum.total),
      pendingStudentVerifications,
      pendingOrders,
      unreadMessages,
      outOfStockProducts,
      lowStockVariants,
      productsWithoutCost,
      thisMonth: {
        products: currentMonthProducts,
        users: currentMonthUsers,
        orders: currentMonthOrders,
        revenue: toNumber(currentMonthRevenue._sum.total),
      },
      lastMonth: {
        products: lastMonthProducts,
        users: lastMonthUsers,
        orders: lastMonthOrders,
        revenue: toNumber(lastMonthRevenue._sum.total),
      },
      recentActivity,
    })
  } catch (error) {
    console.error('Dashboard API Error:', error)
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 })
  }
}
