import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const DAY_MS = 24 * 60 * 60 * 1000

type RangeKey = '7days' | '30days' | '3months' | '6months' | '1year'

const RANGE_DAYS: Record<RangeKey, number> = {
  '7days': 7,
  '30days': 30,
  '3months': 90,
  '6months': 180,
  '1year': 365,
}

const toNumber = (value: unknown): number => (value == null ? 0 : Number(value))
const round = (n: number, digits = 2) => Number(n.toFixed(digits))
const pctChange = (current: number, previous: number) =>
  previous > 0 ? round(((current - previous) / previous) * 100, 1) : current > 0 ? 100 : 0

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const raw = searchParams.get('dateRange') || '30days'
    const rangeKey: RangeKey = raw in RANGE_DAYS ? (raw as RangeKey) : '30days'
    const days = RANGE_DAYS[rangeKey]

    const now = new Date()
    const currentStart = new Date(now.getTime() - days * DAY_MS)
    const previousStart = new Date(now.getTime() - 2 * days * DAY_MS)

    const inCurrent = { gte: currentStart, lte: now }
    const inPrevious = { gte: previousStart, lt: currentStart }

    const [
      currentPaid,
      previousPaid,
      currentOrders,
      previousOrders,
      currentCustomers,
      previousCustomers,
      currentItems,
      previousItems,
      segmentCounts,
      paidOrders,
      regionStats,
      totalClients,
    ] = await Promise.all([
      prisma.order.aggregate({ _sum: { total: true }, _count: true, where: { paymentStatus: 'PAID', createdAt: inCurrent } }),
      prisma.order.aggregate({ _sum: { total: true }, _count: true, where: { paymentStatus: 'PAID', createdAt: inPrevious } }),
      prisma.order.count({ where: { createdAt: inCurrent } }),
      prisma.order.count({ where: { createdAt: inPrevious } }),
      prisma.user.count({ where: { role: 'CLIENT', createdAt: inCurrent } }),
      prisma.user.count({ where: { role: 'CLIENT', createdAt: inPrevious } }),
      // Paid line items in the current period (revenue = price * quantity)
      prisma.orderItem.findMany({
        where: { order: { paymentStatus: 'PAID', createdAt: inCurrent } },
        select: {
          productId: true,
          quantity: true,
          price: true,
          product: { select: { name: true, category: { select: { name: true } } } },
        },
      }),
      prisma.orderItem.findMany({
        where: { order: { paymentStatus: 'PAID', createdAt: inPrevious } },
        select: { productId: true, quantity: true, price: true },
      }),
      prisma.user.groupBy({ by: ['isStudent'], _count: true, where: { role: 'CLIENT' } }),
      prisma.order.findMany({
        where: { paymentStatus: 'PAID', createdAt: inCurrent },
        select: { total: true, createdAt: true, user: { select: { isStudent: true } } },
      }),
      prisma.user.groupBy({
        by: ['region'],
        _count: true,
        where: { role: 'CLIENT', region: { not: null } },
        orderBy: { _count: { region: 'desc' } },
        take: 1,
      }),
      prisma.user.count({ where: { role: 'CLIENT' } }),
    ])

    // ---- Delivered / cancelled orders and profit -------------------------
    const [deliveredAgg, cancelledAgg, deliveredItems] = await Promise.all([
      prisma.order.aggregate({ _sum: { total: true, shippingCost: true }, _count: true, where: { status: 'DELIVERED', createdAt: inCurrent } }),
      prisma.order.aggregate({ _sum: { total: true }, _count: true, where: { status: 'CANCELLED', createdAt: inCurrent } }),
      prisma.orderItem.findMany({
        where: { order: { status: 'DELIVERED', createdAt: inCurrent } },
        select: {
          productId: true,
          quantity: true,
          price: true,
          costPrice: true,
          product: { select: { name: true, sku: true, costPrice: true } },
        },
      }),
    ])

    const deliveredByProduct = new Map<
      string,
      { name: string; sku: string; units: number; revenue: number; cost: number; unitsWithoutCost: number }
    >()
    for (const item of deliveredItems) {
      const entry = deliveredByProduct.get(item.productId) ?? {
        name: item.product?.name ?? 'Unknown product',
        sku: item.product?.sku ?? '',
        units: 0,
        revenue: 0,
        cost: 0,
        unitsWithoutCost: 0,
      }
      // Cost recorded on the order line; older lines fall back to the product's current cost
      const unitCost = item.costPrice ?? item.product?.costPrice ?? null
      entry.units += item.quantity
      entry.revenue += toNumber(item.price) * item.quantity
      if (unitCost === null) entry.unitsWithoutCost += item.quantity
      else entry.cost += toNumber(unitCost) * item.quantity
      deliveredByProduct.set(item.productId, entry)
    }

    const productSales = [...deliveredByProduct.entries()]
      .sort((a, b) => b[1].units - a[1].units)
      .map(([id, p]) => ({
        id,
        name: p.name,
        sku: p.sku,
        units: p.units,
        revenue: round(p.revenue),
        cost: round(p.cost),
        // Only meaningful when every piece has a cost
        profit: p.unitsWithoutCost === 0 ? round(p.revenue - p.cost) : null,
        unitsWithoutCost: p.unitsWithoutCost,
      }))

    // Order totals include the delivery fee, which is not product revenue
    const deliveredRevenue = toNumber(deliveredAgg._sum.total) - toNumber(deliveredAgg._sum.shippingCost)
    const deliveredCost = productSales.reduce((sum, p) => sum + p.cost, 0)
    const sales = {
      delivered: {
        orders: deliveredAgg._count,
        revenue: round(deliveredRevenue),
        units: productSales.reduce((sum, p) => sum + p.units, 0),
      },
      cancelled: { orders: cancelledAgg._count, value: round(toNumber(cancelledAgg._sum.total)) },
      cost: round(deliveredCost),
      // Delivered order totals (after discounts) minus the cost of the pieces
      profit: round(deliveredRevenue - deliveredCost),
      unitsWithoutCost: productSales.reduce((sum, p) => sum + p.unitsWithoutCost, 0),
    }

    // ---- KPIs ------------------------------------------------------------
    const currentRevenue = toNumber(currentPaid._sum.total)
    const previousRevenue = toNumber(previousPaid._sum.total)
    const currentPaidCount = currentPaid._count
    const previousPaidCount = previousPaid._count
    const avgOrderValue = currentPaidCount > 0 ? currentRevenue / currentPaidCount : 0
    const prevAvgOrderValue = previousPaidCount > 0 ? previousRevenue / previousPaidCount : 0

    // ---- Revenue series (bucketed by day / week / month) -----------------
    const bucket: 'day' | 'week' | 'month' = days <= 30 ? 'day' : days <= 180 ? 'week' : 'month'
    const bucketMs = bucket === 'day' ? DAY_MS : bucket === 'week' ? 7 * DAY_MS : 0

    const bucketStart = (d: Date) => {
      if (bucket === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
      const offset = Math.floor((d.getTime() - currentStart.getTime()) / bucketMs)
      return currentStart.getTime() + offset * bucketMs
    }
    const bucketLabel = (ts: number) => {
      const d = new Date(ts)
      if (bucket === 'month') return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    }

    const seriesMap = new Map<number, { revenue: number; orders: number }>()
    // Pre-fill buckets so the chart has a continuous axis
    if (bucket === 'month') {
      const cursor = new Date(currentStart.getFullYear(), currentStart.getMonth(), 1)
      while (cursor.getTime() <= now.getTime()) {
        seriesMap.set(cursor.getTime(), { revenue: 0, orders: 0 })
        cursor.setMonth(cursor.getMonth() + 1)
      }
    } else {
      for (let t = currentStart.getTime(); t <= now.getTime(); t += bucketMs) {
        seriesMap.set(t, { revenue: 0, orders: 0 })
      }
    }

    for (const order of paidOrders) {
      const key = bucketStart(order.createdAt)
      const entry = seriesMap.get(key) ?? { revenue: 0, orders: 0 }
      entry.revenue += toNumber(order.total)
      entry.orders += 1
      seriesMap.set(key, entry)
    }
    const revenueSeries = [...seriesMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([ts, v]) => ({ label: bucketLabel(ts), revenue: round(v.revenue), orders: v.orders }))

    // ---- Top products & categories --------------------------------------
    const productAgg = new Map<string, { name: string; category: string; units: number; revenue: number }>()
    const categoryAgg = new Map<string, { units: number; revenue: number }>()
    for (const item of currentItems) {
      const lineRevenue = toNumber(item.price) * item.quantity
      const categoryName = item.product?.category?.name ?? 'Uncategorised'
      const p = productAgg.get(item.productId) ?? {
        name: item.product?.name ?? 'Unknown product',
        category: categoryName,
        units: 0,
        revenue: 0,
      }
      p.units += item.quantity
      p.revenue += lineRevenue
      productAgg.set(item.productId, p)

      const c = categoryAgg.get(categoryName) ?? { units: 0, revenue: 0 }
      c.units += item.quantity
      c.revenue += lineRevenue
      categoryAgg.set(categoryName, c)
    }

    const previousProductRevenue = new Map<string, number>()
    for (const item of previousItems) {
      previousProductRevenue.set(item.productId, (previousProductRevenue.get(item.productId) ?? 0) + toNumber(item.price) * item.quantity)
    }

    const topProducts = [...productAgg.entries()]
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 5)
      .map(([id, p]) => ({
        id,
        name: p.name,
        category: p.category,
        units: p.units,
        revenue: round(p.revenue),
        trend: pctChange(p.revenue, previousProductRevenue.get(id) ?? 0),
      }))

    const categoryTotal = [...categoryAgg.values()].reduce((sum, c) => sum + c.revenue, 0)
    const categories = [...categoryAgg.entries()]
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .map(([name, c]) => ({
        name,
        units: c.units,
        revenue: round(c.revenue),
        share: categoryTotal > 0 ? round((c.revenue / categoryTotal) * 100, 1) : 0,
      }))

    // ---- Customer segments ------------------------------------------------
    const revenueBySegment = { student: 0, professional: 0 }
    for (const order of paidOrders) {
      if (order.user.isStudent) revenueBySegment.student += toNumber(order.total)
      else revenueBySegment.professional += toNumber(order.total)
    }
    const countBySegment = { student: 0, professional: 0 }
    for (const seg of segmentCounts) {
      if (seg.isStudent) countBySegment.student = seg._count
      else countBySegment.professional = seg._count
    }
    const customerSegments = [
      { key: 'professional', type: 'Medical professionals', count: countBySegment.professional, revenue: revenueBySegment.professional },
      { key: 'student', type: 'Medical students', count: countBySegment.student, revenue: revenueBySegment.student },
    ].map((s) => ({
      ...s,
      revenue: round(s.revenue),
      percentage: totalClients > 0 ? round((s.count / totalClients) * 100, 1) : 0,
    }))

    // ---- Insights (only real data) --------------------------------------
    const topRegion = regionStats[0]
    const insights = {
      topRegion: topRegion?.region ?? null,
      topRegionPercentage: topRegion && totalClients > 0 ? round((topRegion._count / totalClients) * 100, 1) : 0,
      bestCategory: categories[0]?.name ?? null,
      bestCategoryShare: categories[0]?.share ?? 0,
      paidOrderRate: currentOrders > 0 ? round((currentPaidCount / currentOrders) * 100, 1) : 0,
      unitsSold: currentItems.reduce((sum, i) => sum + i.quantity, 0),
    }

    return NextResponse.json({
      range: {
        key: rangeKey,
        days,
        start: currentStart.toISOString(),
        end: now.toISOString(),
        previousStart: previousStart.toISOString(),
        previousEnd: currentStart.toISOString(),
        bucket,
      },
      revenue: { current: round(currentRevenue), previous: round(previousRevenue), change: pctChange(currentRevenue, previousRevenue) },
      orders: { current: currentOrders, previous: previousOrders, change: pctChange(currentOrders, previousOrders) },
      paidOrders: { current: currentPaidCount, previous: previousPaidCount, change: pctChange(currentPaidCount, previousPaidCount) },
      customers: { current: currentCustomers, previous: previousCustomers, change: pctChange(currentCustomers, previousCustomers) },
      avgOrderValue: { current: round(avgOrderValue), previous: round(prevAvgOrderValue), change: pctChange(avgOrderValue, prevAvgOrderValue) },
      revenueSeries,
      topProducts,
      categories,
      customerSegments,
      insights,
      sales,
      productSales,
    })
  } catch (error) {
    console.error('Analytics API Error:', error)
    return NextResponse.json({ error: 'Failed to fetch analytics data' }, { status: 500 })
  }
}
