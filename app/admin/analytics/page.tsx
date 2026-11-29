"use client"

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  ShoppingCart,
  Package,
  Target,
  Globe,
  Layers,
  CreditCard,
  Boxes,
  ArrowRight,
} from 'lucide-react'
import {
  PageContainer,
  PageHeader,
  StatCard,
  Card,
  CardHeader,
  LoadingState,
  ErrorState,
  EmptyState,
  Badge,
  TableWrapper,
  tableClassName,
  thClassName,
  tdClassName,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (mirror app/api/admin/analytics/route.ts)
 * ------------------------------------------------------------------------- */

type RangeKey = '7days' | '30days' | '3months' | '6months' | '1year'

interface Metric {
  current: number
  previous: number
  change: number
}

interface SeriesPoint {
  label: string
  revenue: number
  orders: number
}

interface TopProduct {
  id: string
  name: string
  category: string
  units: number
  revenue: number
  trend: number
}

interface CategoryStat {
  name: string
  units: number
  revenue: number
  share: number
}

interface CustomerSegment {
  key: string
  type: string
  count: number
  percentage: number
  revenue: number
}

interface AnalyticsResponse {
  range: { key: RangeKey; days: number; start: string; end: string; previousStart: string; previousEnd: string; bucket: 'day' | 'week' | 'month' }
  revenue: Metric
  orders: Metric
  paidOrders: Metric
  customers: Metric
  avgOrderValue: Metric
  revenueSeries: SeriesPoint[]
  topProducts: TopProduct[]
  categories: CategoryStat[]
  customerSegments: CustomerSegment[]
  insights: {
    topRegion: string | null
    topRegionPercentage: number
    bestCategory: string | null
    bestCategoryShare: number
    paidOrderRate: number
    unitsSold: number
  }
  sales: {
    delivered: { orders: number; revenue: number; units: number }
    cancelled: { orders: number; value: number }
    cost: number
    profit: number
    unitsWithoutCost: number
  }
  productSales: ProductSale[]
}

interface ProductSale {
  id: string
  name: string
  sku: string
  units: number
  revenue: number
  cost: number
  profit: number | null
  unitsWithoutCost: number
}

const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7days', label: '7 days' },
  { key: '30days', label: '30 days' },
  { key: '3months', label: '3 months' },
  { key: '6months', label: '6 months' },
  { key: '1year', label: '1 year' },
]

const formatMoney = (n: number) => `${n.toFixed(2)} TND`
const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function ChangeBadge({ value }: { value: number }) {
  const tone = value > 0 ? 'green' : value < 0 ? 'red' : 'slate'
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus
  return (
    <Badge tone={tone}>
      <Icon className="h-3 w-3" />
      {value > 0 ? '+' : ''}
      {value.toFixed(1)}%
    </Badge>
  )
}

function ChangeHint({ metric }: { metric: Metric }) {
  const value = metric.change
  // The API reports +100% when the previous period was empty; say that instead of a made-up percentage
  if (metric.previous === 0 && metric.current > 0) return <>Nothing in the previous period to compare with</>
  return (
    <>
      <span className={cn('font-medium', value > 0 ? 'text-pine' : value < 0 ? 'text-red-600' : 'text-muted')}>
        {value > 0 ? '+' : ''}
        {value.toFixed(1)}%
      </span>{' '}
      vs previous period
    </>
  )
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState<RangeKey>('30days')
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState('')
  const hasLoadedRef = useRef(false)
  const toast = useToast()

  const fetchAnalytics = useCallback(async (range: RangeKey, initial: boolean) => {
    if (initial) setIsLoading(true)
    else setIsRefreshing(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/analytics?dateRange=${range}`)
      if (!response.ok) throw new Error('Failed to fetch analytics data')
      const data: AnalyticsResponse = await response.json()
      setAnalytics(data)
      hasLoadedRef.current = true
    } catch (err) {
      console.error('Error fetching analytics:', err)
      if (initial) setError('Failed to load analytics data')
      else toast.error('Could not update analytics', 'The previous data is still shown. Try another range or reload.')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    fetchAnalytics(dateRange, !hasLoadedRef.current)
  }, [dateRange, fetchAnalytics])

  const rangeSelector = (
    <div role="group" aria-label="Date range" className="flex w-full rounded-lg border border-field bg-white p-0.5 shadow-sm sm:inline-flex sm:w-auto">
      {RANGES.map((r) => {
        const active = r.key === dateRange
        return (
          <button
            key={r.key}
            type="button"
            aria-pressed={active}
            disabled={isRefreshing}
            onClick={() => setDateRange(r.key)}
            className={cn(
              'flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus:outline-none sm:px-3 focus-visible:ring-2 focus-visible:ring-pine disabled:cursor-not-allowed sm:text-sm',
              active ? 'bg-ink text-white shadow-sm' : 'text-muted hover:bg-mist hover:text-ink',
            )}
          >
            {r.label}
          </button>
        )
      })}
    </div>
  )

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading analytics…" />
      </PageContainer>
    )
  }

  if (error || !analytics) {
    return (
      <PageContainer>
        <ErrorState
          title="Could not load analytics"
          message={error || 'Failed to load analytics data'}
          onRetry={() => fetchAnalytics(dateRange, true)}
        />
      </PageContainer>
    )
  }

  const { range, revenueSeries, topProducts, categories, customerSegments, insights, sales, productSales } = analytics
  const maxSeriesRevenue = Math.max(0, ...revenueSeries.map((p) => p.revenue))
  const hasSeriesData = maxSeriesRevenue > 0
  const periodLabel = `${formatDate(range.start)} – ${formatDate(range.end)}`

  return (
    <PageContainer className={cn(isRefreshing && 'opacity-70 transition-opacity')}>
      <PageHeader
        title="Analytics"
        description={`Sales, customers and product performance · ${periodLabel}, compared with the previous ${range.days} days.`}
        actions={rangeSelector}
      />

      {/* KPI row */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Paid revenue"
          value={formatMoney(analytics.revenue.current)}
          icon={TrendingUp}
          color="emerald"
          hint={<ChangeHint metric={analytics.revenue} />}
        />
        <StatCard
          label="Orders"
          value={analytics.orders.current}
          icon={ShoppingCart}
          color="blue"
          hint={<ChangeHint metric={analytics.orders} />}
        />
        <StatCard
          label="New customers"
          value={analytics.customers.current}
          icon={Users}
          color="violet"
          hint={<ChangeHint metric={analytics.customers} />}
        />
        <StatCard
          label="Avg. order value"
          value={formatMoney(analytics.avgOrderValue.current)}
          icon={Target}
          color="amber"
          hint={<ChangeHint metric={analytics.avgOrderValue} />}
        />
      </div>

      {/* Delivered / cancelled orders and profit */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Delivered orders"
          value={sales.delivered.orders}
          icon={Package}
          color="emerald"
          hint={`${formatMoney(sales.delivered.revenue)} · ${sales.delivered.units} pieces`}
        />
        <StatCard
          label="Cancelled orders"
          value={sales.cancelled.orders}
          icon={Minus}
          color="slate"
          hint={`${formatMoney(sales.cancelled.value)} not collected`}
        />
        <StatCard
          label="Cost of delivered pieces"
          value={formatMoney(sales.cost)}
          icon={Boxes}
          color="amber"
          hint={
            sales.unitsWithoutCost > 0
              ? `Understated: ${sales.unitsWithoutCost} pieces have no cost set`
              : 'Cost per piece × pieces delivered'
          }
        />
        <StatCard
          label="Profit on delivered orders"
          value={formatMoney(sales.profit)}
          icon={CreditCard}
          color="violet"
          hint={
            sales.unitsWithoutCost > 0
              ? `Overstated: ${sales.unitsWithoutCost} pieces have no cost set`
              : 'Delivered order totals, delivery fee excluded, minus cost'
          }
        />
      </div>

      {/* Pieces sold per product (delivered orders only) */}
      <div className="mb-6 rounded-xl border border-line bg-white shadow-sm">
        <div className="border-b border-line px-5 py-4">
          <h3 className="text-base font-semibold text-ink">Sales by product</h3>
          <p className="text-sm text-muted">
            Pieces from orders placed in the selected period that are now delivered. Revenue here is item price × pieces, before
            shipping and discounts.
          </p>
        </div>
        <TableWrapper>
          <table className={tableClassName}>
            <thead>
              <tr>
                <th className={thClassName}>Product</th>
                <th className={cn(thClassName, 'text-right')}>Pieces delivered</th>
                <th className={cn(thClassName, 'text-right')}>Revenue</th>
                <th className={cn(thClassName, 'text-right')}>Cost</th>
                <th className={cn(thClassName, 'text-right')}>Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {productSales.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-0">
                    <EmptyState
                      icon={Package}
                      title="No delivered orders in this period"
                      description="Products appear here once their orders are marked as delivered."
                    />
                  </td>
                </tr>
              ) : (
                productSales.map((product) => (
                  <tr key={product.id} className="hover:bg-[#f6f7f4]">
                    <td className={tdClassName}>
                      <p className="truncate font-medium text-ink">{product.name}</p>
                      <p className="truncate text-xs text-muted">{product.sku}</p>
                    </td>
                    <td className={cn(tdClassName, 'text-right tabular-nums')}>{product.units}</td>
                    <td className={cn(tdClassName, 'text-right tabular-nums')}>{formatMoney(product.revenue)}</td>
                    <td className={cn(tdClassName, 'text-right tabular-nums')}>
                      {product.unitsWithoutCost > 0 ? '—' : formatMoney(product.cost)}
                    </td>
                    <td className={cn(tdClassName, 'text-right font-medium tabular-nums text-ink')}>
                      {product.profit === null ? (
                        <span className="text-xs font-normal text-muted">Set a cost on the product</span>
                      ) : (
                        formatMoney(product.profit)
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableWrapper>
      </div>

      {/* Revenue chart + segments */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Revenue trend"
            description={`Paid revenue per ${range.bucket}`}
            actions={
              <span className="text-sm text-muted">
                Previous period: <span className="font-medium text-ink">{formatMoney(analytics.revenue.previous)}</span>
              </span>
            }
          />
          {!hasSeriesData ? (
            <EmptyState
              icon={BarChart3}
              title="No paid revenue in this period"
              description="Revenue from orders marked as paid will appear here."
              className="py-10"
            />
          ) : (
            <div className="overflow-x-auto">
              <div className="flex h-56 min-w-[420px] items-end gap-1 border-b border-line pb-px" role="img" aria-label="Revenue per period">
                {revenueSeries.map((point, i) => {
                  const height = maxSeriesRevenue > 0 ? (point.revenue / maxSeriesRevenue) * 100 : 0
                  // Keep the tooltip inside the scroll area: outside it, it is clipped and never visible
                  const tipAlign =
                    i < revenueSeries.length / 3 ? 'left-0' : i >= (revenueSeries.length * 2) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                  return (
                    <div
                      key={`${point.label}-${i}`}
                      tabIndex={0}
                      className="group relative flex h-full flex-1 flex-col justify-end focus:outline-none"
                    >
                      <div
                        className={cn('w-full rounded-t-sm transition-colors', point.revenue > 0 ? 'bg-char group-hover:bg-pine group-focus:bg-pine' : 'bg-mist')}
                        style={{ height: `${Math.max(height, point.revenue > 0 ? 2 : 1)}%` }}
                      />
                      <div
                        className={cn(
                          'pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white shadow group-hover:block group-focus:block',
                          tipAlign,
                        )}
                      >
                        <span className="font-semibold">{point.label}</span> · {formatMoney(point.revenue)} · {point.orders} order{point.orders === 1 ? '' : 's'}
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="mt-2 flex min-w-[420px] justify-between text-xs text-muted">
                <span>{revenueSeries[0]?.label}</span>
                {revenueSeries.length > 2 && <span>{revenueSeries[Math.floor(revenueSeries.length / 2)]?.label}</span>}
                <span>{revenueSeries[revenueSeries.length - 1]?.label}</span>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Customer segments" description="Share of all customers · revenue in period" />
          <div className="space-y-5">
            {customerSegments.map((segment) => (
              <div key={segment.key}>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{segment.type}</span>
                  <span className="text-sm tabular-nums text-muted">{segment.percentage.toFixed(1)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-mist">
                  <div
                    className={cn('h-2 rounded-full', segment.key === 'student' ? 'bg-violet-500' : 'bg-char')}
                    style={{ width: `${Math.min(segment.percentage, 100)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
                  <span>
                    {segment.count} customer{segment.count === 1 ? '' : 's'}
                  </span>
                  <span className="font-medium text-ink">{formatMoney(segment.revenue)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3 border-t border-line pt-5">
            <InsightRow icon={CreditCard} label="Paid order rate" value={`${insights.paidOrderRate.toFixed(1)}%`} hint={`${analytics.paidOrders.current} of ${analytics.orders.current} orders paid`} />
            <InsightRow icon={Boxes} label="Units sold" value={insights.unitsSold.toString()} hint="Across paid orders" />
            <InsightRow
              icon={Globe}
              label="Top region"
              value={insights.topRegion ?? '—'}
              hint={insights.topRegion ? `${insights.topRegionPercentage.toFixed(1)}% of customers` : 'No customer regions recorded'}
            />
            <InsightRow
              icon={Layers}
              label="Best category"
              value={insights.bestCategory ?? '—'}
              hint={insights.bestCategory ? `${insights.bestCategoryShare.toFixed(1)}% of paid revenue` : 'No paid sales in this period'}
            />
          </div>
        </Card>
      </div>

      {/* Top products + categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-ink">Top products</h3>
              <p className="text-sm text-muted">By paid revenue in the selected period</p>
            </div>
            <Link href="/admin/products" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
              All products
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <TableWrapper>
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>Product</th>
                  <th className={cn(thClassName, 'text-right')}>Units</th>
                  <th className={cn(thClassName, 'text-right')}>Revenue</th>
                  <th className={cn(thClassName, 'text-right')}>Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {topProducts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-0">
                      <EmptyState
                        icon={Package}
                        title="No product sales yet"
                        description="Products from paid orders in this period will be ranked here."
                      />
                    </td>
                  </tr>
                ) : (
                  topProducts.map((product, index) => (
                    <tr key={product.id} className="hover:bg-[#f6f7f4]">
                      <td className={tdClassName}>
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-mist text-xs font-semibold text-muted">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">{product.name}</p>
                            <p className="truncate text-xs text-muted">{product.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className={cn(tdClassName, 'text-right tabular-nums')}>{product.units}</td>
                      <td className={cn(tdClassName, 'text-right font-medium tabular-nums text-ink')}>{formatMoney(product.revenue)}</td>
                      <td className={cn(tdClassName, 'text-right')}>
                        <ChangeBadge value={product.trend} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableWrapper>
        </div>

        <Card>
          <CardHeader title="Categories" description="Share of paid revenue" />
          {categories.length === 0 ? (
            <EmptyState icon={Layers} title="No category sales" description="Category performance appears once orders are paid." className="py-8" />
          ) : (
            <ul className="space-y-4">
              {categories.slice(0, 6).map((category) => (
                <li key={category.name}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-ink">{category.name}</span>
                    <span className="flex-shrink-0 text-sm tabular-nums text-muted">{category.share.toFixed(1)}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-mist">
                    <div className="h-2 rounded-full bg-char" style={{ width: `${Math.min(category.share, 100)}%` }} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
                    <span>
                      {category.units} unit{category.units === 1 ? '' : 's'}
                    </span>
                    <span className="font-medium text-ink">{formatMoney(category.revenue)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PageContainer>
  )
}

function InsightRow({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-mist text-muted">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-muted">{label}</p>
          <p className="truncate text-sm font-semibold text-ink">{value}</p>
        </div>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </div>
  )
}
