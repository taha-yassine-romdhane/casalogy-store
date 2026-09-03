import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

function getDatePeriods(dateRange: string, now: Date) {
  const periods = {
    current: { start: new Date(), end: now },
    previous: { start: new Date(), end: new Date() }
  }
  switch (dateRange) {
    case '7days':
      periods.current.start = new Date(now.getTime() - 7 * 86400000)
      periods.previous.start = new Date(now.getTime() - 14 * 86400000)
      periods.previous.end = new Date(now.getTime() - 7 * 86400000)
      break
    case '30days':
      periods.current.start = new Date(now.getTime() - 30 * 86400000)
      periods.previous.start = new Date(now.getTime() - 60 * 86400000)
      periods.previous.end = new Date(now.getTime() - 30 * 86400000)
      break
    case '3months':
      periods.current.start = new Date(now.getTime() - 90 * 86400000)
      periods.previous.start = new Date(now.getTime() - 180 * 86400000)
      periods.previous.end = new Date(now.getTime() - 90 * 86400000)
      break
    case '6months':
      periods.current.start = new Date(now.getTime() - 180 * 86400000)
      periods.previous.start = new Date(now.getTime() - 360 * 86400000)
      periods.previous.end = new Date(now.getTime() - 180 * 86400000)
      break
    case '1year':
      periods.current.start = new Date(now.getTime() - 365 * 86400000)
      periods.previous.start = new Date(now.getTime() - 730 * 86400000)
      periods.previous.end = new Date(now.getTime() - 365 * 86400000)
      break
  }
  return periods
}

function getTruncUnit(dateRange: string): string {
  if (dateRange === '1year' || dateRange === '6months') return 'month'
  if (dateRange === '3months') return 'week'
  return 'day'
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const dateRange = searchParams.get('dateRange') || '30days'
    const now = new Date()
    const periods = getDatePeriods(dateRange, now)
    const truncUnit = getTruncUnit(dateRange)

    const [
      currentRevenue,
      previousRevenue,
      currentOrders,
      previousOrders,
      currentCustomers,
      previousCustomers,
      topProductsRaw,
      customerSegments,
      orderStatusCounts,
      regionStats,
    ] = await Promise.all([
      prisma.order.aggregate({
        _sum: { total: true },
        where: { paymentStatus: 'PAID', createdAt: { gte: periods.current.start, lte: periods.current.end } },
      }),
      prisma.order.aggregate({
        _sum: { total: true },
        where: { paymentStatus: 'PAID', createdAt: { gte: periods.previous.start, lte: periods.previous.end } },
      }),
      prisma.order.count({ where: { createdAt: { gte: periods.current.start, lte: periods.current.end } } }),
      prisma.order.count({ where: { createdAt: { gte: periods.previous.start, lte: periods.previous.end } } }),
      prisma.user.count({ where: { role: 'CLIENT', createdAt: { gte: periods.current.start, lte: periods.current.end } } }),
      prisma.user.count({ where: { role: 'CLIENT', createdAt: { gte: periods.previous.start, lte: periods.previous.end } } }),
      prisma.orderItem.groupBy({
        by: ['productId'],
        _sum: { quantity: true, price: true },
        where: { order: { paymentStatus: 'PAID', createdAt: { gte: periods.current.start, lte: periods.current.end } } },
        orderBy: { _sum: { price: 'desc' } },
        take: 8,
      }),
      prisma.user.groupBy({ by: ['isStudent'], _count: true, where: { role: 'CLIENT' } }),
      prisma.order.groupBy({
        by: ['status'],
        _count: true,
        where: { createdAt: { gte: periods.current.start, lte: periods.current.end } },
      }),
      prisma.user.groupBy({
        by: ['region'],
        _count: true,
        where: { role: 'CLIENT', region: { not: null } },
        orderBy: { _count: { region: 'desc' } },
        take: 1,
      }),
    ])

    // Batch fetch product details + images
    const topProductIds = topProductsRaw.map(p => p.productId)
    const productDetails = await prisma.product.findMany({
      where: { id: { in: topProductIds } },
      include: {
        category: true,
        images: { where: { isMain: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
      },
    })
    const productMap = new Map(productDetails.map(p => [p.id, p]))

    // Previous period sales for top products (batch)
    const prevSales = await prisma.orderItem.groupBy({
      by: ['productId'],
      _sum: { price: true, quantity: true },
      where: {
        productId: { in: topProductIds },
        order: { paymentStatus: 'PAID', createdAt: { gte: periods.previous.start, lte: periods.previous.end } },
      },
    })
    const prevSalesMap = new Map(prevSales.map(p => [p.productId, Number(p._sum.price || 0)]))

    const topProducts = topProductsRaw.map((item, index) => {
      const product = productMap.get(item.productId)
      const currRev = Number(item._sum.price || 0)
      const prevRev = prevSalesMap.get(item.productId) || 0
      const trend = prevRev > 0 ? ((currRev - prevRev) / prevRev) * 100 : currRev > 0 ? 100 : 0
      return {
        id: product?.id || item.productId,
        rank: index + 1,
        name: product?.name || 'Unknown Product',
        category: product?.category.name || 'Unknown',
        image: product?.images[0]?.url || null,
        price: Number(product?.price || 0),
        sales: Number(item._sum.quantity || 0),
        revenue: currRev,
        trend: Number(trend.toFixed(1)),
      }
    })

    // Revenue trend via raw SQL
    interface TrendRow { period: Date; revenue: string; order_count: string | bigint }
    const safeUnit = ['day', 'week', 'month'].includes(truncUnit) ? truncUnit : 'day'
    const trendRows = await prisma.$queryRawUnsafe<TrendRow[]>(
      `SELECT DATE_TRUNC('${safeUnit}', "createdAt") AS period,
              COALESCE(SUM(total), 0) AS revenue,
              COUNT(*) AS order_count
       FROM orders
       WHERE "paymentStatus" = 'PAID'
         AND "createdAt" >= $1 AND "createdAt" <= $2
       GROUP BY DATE_TRUNC('${safeUnit}', "createdAt")
       ORDER BY period`,
      periods.current.start,
      periods.current.end
    )
    const revenueTrend = trendRows.map(row => ({
      period: new Date(row.period).toISOString(),
      revenue: Number(row.revenue),
      orders: Number(row.order_count),
    }))

    // Category revenue via raw SQL
    interface CatRow { category_name: string; revenue: string; units: string | bigint }
    const catRows = await prisma.$queryRawUnsafe<CatRow[]>(
      `SELECT c.name AS category_name,
              COALESCE(SUM(oi.price), 0) AS revenue,
              COALESCE(SUM(oi.quantity), 0) AS units
       FROM order_items oi
       JOIN products p ON oi."productId" = p.id
       JOIN categories c ON p."categoryId" = c.id
       JOIN orders o ON oi."orderId" = o.id
       WHERE o."paymentStatus" = 'PAID'
         AND o."createdAt" >= $1 AND o."createdAt" <= $2
       GROUP BY c.id, c.name
       ORDER BY revenue DESC
       LIMIT 6`,
      periods.current.start,
      periods.current.end
    )
    const categoryRevenue = catRows.map(row => ({
      name: row.category_name,
      revenue: Number(row.revenue),
      units: Number(row.units),
    }))

    // Metrics
    const currPeriodRevenue = Number(currentRevenue._sum.total || 0)
    const prevPeriodRevenue = Number(previousRevenue._sum.total || 0)
    const pct = (curr: number, prev: number) =>
      prev > 0 ? Number(((curr - prev) / prev * 100).toFixed(1)) : curr > 0 ? 100 : 0

    const avgOrderValue = currentOrders > 0 ? currPeriodRevenue / currentOrders : 0
    const prevAvgOrderValue = previousOrders > 0 ? prevPeriodRevenue / previousOrders : 0

    const totalUsers = customerSegments.reduce((s, seg) => s + seg._count, 0)
    const processedSegments = customerSegments.map(seg => ({
      type: seg.isStudent ? 'Medical Students' : 'Medical Professionals',
      count: seg._count,
      percentage: totalUsers > 0 ? Number((seg._count / totalUsers * 100).toFixed(1)) : 0,
      revenue: 0,
    }))

    return NextResponse.json({
      revenue: { current: currPeriodRevenue, previous: prevPeriodRevenue, change: pct(currPeriodRevenue, prevPeriodRevenue) },
      orders: { current: currentOrders, previous: previousOrders, change: pct(currentOrders, previousOrders) },
      customers: { current: currentCustomers, previous: previousCustomers, change: pct(currentCustomers, previousCustomers) },
      avgOrderValue: { current: avgOrderValue, previous: prevAvgOrderValue, change: pct(avgOrderValue, prevAvgOrderValue) },
      topProducts,
      customerSegments: processedSegments,
      orderStatusBreakdown: orderStatusCounts.map(s => ({ status: s.status, count: s._count })),
      categoryRevenue,
      revenueTrend,
      insights: {
        topRegion: regionStats[0]?.region || 'Tunisia',
        topRegionPercentage: regionStats[0] && totalUsers > 0
          ? (regionStats[0]._count / totalUsers * 100).toFixed(1)
          : '0',
        conversionRate: 3.2,
        bestCategory: categoryRevenue[0]?.name || 'N/A',
      },
    })
  } catch (error) {
    console.error('Analytics API Error:', error)
    return NextResponse.json({ error: 'Failed to fetch analytics data' }, { status: 500 })
  }
}
