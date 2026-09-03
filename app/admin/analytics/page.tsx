"use client"

import { useState, useEffect } from 'react'
import Image from 'next/image'
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  ShoppingCart,
  Target,
  Minus,
  RefreshCw,
  AlertCircle,
  Package,
  Globe,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Metric { current: number; previous: number; change: number }

interface TopProduct {
  id: string; rank: number; name: string; category: string
  image: string | null; price: number; sales: number; revenue: number; trend: number
}

interface CustomerSegment { type: string; count: number; percentage: number; revenue: number }
interface OrderStatusItem { status: string; count: number }
interface CategoryRevItem { name: string; revenue: number; units: number }
interface TrendPoint { period: string; revenue: number; orders: number }

interface AnalyticsResponse {
  revenue: Metric; orders: Metric; customers: Metric; avgOrderValue: Metric
  topProducts: TopProduct[]
  customerSegments: CustomerSegment[]
  orderStatusBreakdown: OrderStatusItem[]
  categoryRevenue: CategoryRevItem[]
  revenueTrend: TrendPoint[]
  insights: { topRegion: string; topRegionPercentage: string; conversionRate: number; bestCategory: string }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n.toLocaleString('en-TN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fmtShort = (n: number) => {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return n.toFixed(0)
}

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  PENDING:    { label: 'Pending',    color: 'text-amber-700',   bg: 'bg-amber-50 border-amber-200' },
  CONFIRMED:  { label: 'Confirmed',  color: 'text-blue-700',    bg: 'bg-blue-50 border-blue-200' },
  PROCESSING: { label: 'Processing', color: 'text-purple-700',  bg: 'bg-purple-50 border-purple-200' },
  SHIPPED:    { label: 'Shipped',    color: 'text-cyan-700',    bg: 'bg-cyan-50 border-cyan-200' },
  DELIVERED:  { label: 'Delivered',  color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
  CANCELLED:  { label: 'Cancelled',  color: 'text-red-700',     bg: 'bg-red-50 border-red-200' },
  RETURNED:   { label: 'Returned',   color: 'text-slate-700',   bg: 'bg-slate-100 border-slate-200' },
}

const PERIODS = [
  { value: '7days',   label: '7 days' },
  { value: '30days',  label: '30 days' },
  { value: '3months', label: '3 months' },
  { value: '6months', label: '6 months' },
  { value: '1year',   label: '1 year' },
]

function formatTrendLabel(isoDate: string, total: number): string {
  const d = new Date(isoDate)
  if (total <= 14) return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  if (total <= 31) return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ChangeBadge({ change }: { change: number }) {
  if (change === 0) return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
      <Minus className="w-3 h-3" /> 0%
    </span>
  )
  const up = change > 0
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${up ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
      {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {up ? '+' : ''}{change.toFixed(1)}%
    </span>
  )
}

function KpiCard({
  label, value, metric, icon: Icon, accent, suffix = '',
}: {
  label: string; value: string; metric: Metric; icon: React.ElementType; accent: string; suffix?: string
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${accent}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <ChangeBadge change={metric.change} />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}{suffix}</p>
        <p className="text-sm text-slate-500 mt-0.5">{label}</p>
        <p className="text-xs text-slate-400 mt-1">
          vs {metric.previous > 0 ? `${fmtShort(metric.previous)} prev. period` : 'no previous data'}
        </p>
      </div>
    </div>
  )
}

function RevenueTrendChart({ data, dateRange }: { data: TrendPoint[]; dateRange: string }) {
  if (!data.length) {
    return (
      <div className="h-44 flex flex-col items-center justify-center text-slate-400 gap-2">
        <Activity className="w-8 h-8" />
        <p className="text-sm">No revenue data for this period</p>
      </div>
    )
  }

  const maxRev = Math.max(...data.map(d => d.revenue), 1)
  const W = 800
  const H = 150
  const PAD = { top: 16, right: 8, bottom: 28, left: 8 }
  const chartW = W - PAD.left - PAD.right
  const chartH = H - PAD.top - PAD.bottom
  const spacing = chartW / data.length
  const barW = Math.max(3, Math.min(36, spacing - 4))
  const labelStep = Math.max(1, Math.ceil(data.length / 7))

  // Determine granularity for tooltip label
  const labelLen = data.length
  const getLabel = (iso: string) => formatTrendLabel(iso, labelLen)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 176 }}>
      <defs>
        <linearGradient id="trendBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="trendBarHover" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* Zero line */}
      <line
        x1={PAD.left} y1={PAD.top + chartH}
        x2={W - PAD.right} y2={PAD.top + chartH}
        stroke="#e2e8f0" strokeWidth="1"
      />

      {data.map((point, i) => {
        const barH = Math.max(2, (point.revenue / maxRev) * chartH)
        const x = PAD.left + i * spacing + (spacing - barW) / 2
        const y = PAD.top + chartH - barH
        const showLabel = i % labelStep === 0 || i === data.length - 1

        return (
          <g key={i} className="group">
            <rect
              x={x} y={y} width={barW} height={barH}
              rx={barW > 8 ? 3 : 2}
              fill="url(#trendBar)"
            >
              <title>{`${getLabel(point.period)}\n${fmt(point.revenue)} TND\n${point.orders} order${point.orders !== 1 ? 's' : ''}`}</title>
            </rect>
            {showLabel && (
              <text
                x={x + barW / 2} y={H - 4}
                textAnchor="middle" fill="#94a3b8"
                fontSize="9" fontFamily="system-ui, sans-serif"
              >
                {getLabel(point.period)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function TopProductRow({ product, maxRevenue }: { product: TopProduct; maxRevenue: number }) {
  const pct = maxRevenue > 0 ? (product.revenue / maxRevenue) * 100 : 0
  const rankColor = ['bg-amber-400', 'bg-slate-300', 'bg-orange-300'][product.rank - 1] || 'bg-slate-100'
  const rankText = product.rank <= 3 ? 'text-white' : 'text-slate-500'

  return (
    <div className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50/60 transition-colors rounded-xl">
      {/* Rank */}
      <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${rankColor}`}>
        <span className={`text-xs font-bold ${rankText}`}>{product.rank}</span>
      </div>

      {/* Image */}
      <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            width={40} height={40}
            className="w-full h-full object-cover"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-5 h-5 text-slate-300" />
          </div>
        )}
      </div>

      {/* Name + category + bar */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800 truncate">{product.name}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-slate-400 truncate">{product.category}</span>
        </div>
        <div className="mt-1.5 h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="text-right flex-shrink-0">
        <p className="text-sm font-bold text-slate-800">{fmt(product.revenue)} TND</p>
        <div className="flex items-center justify-end gap-1 mt-0.5">
          <span className="text-xs text-slate-400">{product.sales} units</span>
          <span className="text-xs mx-0.5 text-slate-300">·</span>
          {product.trend > 0 ? (
            <span className="text-xs text-emerald-600 flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" />+{product.trend}%
            </span>
          ) : product.trend < 0 ? (
            <span className="text-xs text-red-500 flex items-center gap-0.5">
              <TrendingDown className="w-3 h-3" />{product.trend}%
            </span>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState('30days')
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnalytics = async (range = dateRange) => {
    setIsLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/analytics?dateRange=${range}`)
      if (!res.ok) throw new Error('Failed to fetch')
      setAnalytics(await res.json())
    } catch {
      setError('Failed to load analytics data')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { fetchAnalytics(dateRange) }, [dateRange])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-sm text-slate-500">Loading analytics…</p>
        </div>
      </div>
    )
  }

  if (error || !analytics) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6 text-red-500" />
          </div>
          <p className="text-slate-700 font-medium">{error}</p>
          <button
            onClick={() => fetchAnalytics()}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-xl hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </div>
      </div>
    )
  }

  const maxCategoryRev = Math.max(...analytics.categoryRevenue.map(c => c.revenue), 1)
  const maxProductRev = analytics.topProducts[0]?.revenue || 1
  const totalOrders = analytics.orderStatusBreakdown.reduce((s, o) => s + o.count, 0)

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="text-sm text-slate-500 mt-1">Sales, products, and customer insights</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Period pills */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            {PERIODS.map(p => (
              <button
                key={p.value}
                onClick={() => setDateRange(p.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  dateRange === p.value
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => fetchAnalytics()}
            className="p-2 text-slate-500 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KpiCard
          label="Revenue (TND)" suffix=""
          value={fmt(analytics.revenue.current)}
          metric={analytics.revenue}
          icon={DollarSign}
          accent="bg-gradient-to-br from-emerald-500 to-emerald-600"
        />
        <KpiCard
          label="Total Orders"
          value={analytics.orders.current.toLocaleString()}
          metric={analytics.orders}
          icon={ShoppingCart}
          accent="bg-gradient-to-br from-blue-500 to-blue-600"
        />
        <KpiCard
          label="New Customers"
          value={analytics.customers.current.toLocaleString()}
          metric={analytics.customers}
          icon={Users}
          accent="bg-gradient-to-br from-purple-500 to-purple-600"
        />
        <KpiCard
          label="Avg. Order Value"
          value={fmt(analytics.avgOrderValue.current)}
          metric={analytics.avgOrderValue}
          icon={Target}
          accent="bg-gradient-to-br from-orange-500 to-orange-600"
        />
      </div>

      {/* ── Revenue Trend ── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Revenue Trend</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {analytics.revenueTrend.length} data points · hover bars for details
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-gradient-to-br from-blue-500 to-purple-500" />
              <span className="text-xs text-slate-500">Revenue</span>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900">{fmt(analytics.revenue.current)} TND</p>
              <ChangeBadge change={analytics.revenue.change} />
            </div>
          </div>
        </div>
        <RevenueTrendChart data={analytics.revenueTrend} dateRange={dateRange} />
      </div>

      {/* ── Top Products + Order Status ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* Top Products */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Top Products</h2>
              <p className="text-xs text-slate-400">By revenue in period</p>
            </div>
            <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2 py-1 rounded-lg">
              Top {analytics.topProducts.length}
            </span>
          </div>
          <div className="p-3 space-y-0.5">
            {analytics.topProducts.length > 0 ? (
              analytics.topProducts.map(product => (
                <TopProductRow key={product.id} product={product} maxRevenue={maxProductRev} />
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Package className="w-10 h-10 text-slate-200 mb-3" />
                <p className="text-sm text-slate-400">No product sales in this period</p>
              </div>
            )}
          </div>
        </div>

        {/* Order Status Breakdown */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Order Status</h2>
            <p className="text-xs text-slate-400 mt-0.5">{totalOrders} total orders in period</p>
          </div>
          {analytics.orderStatusBreakdown.length > 0 ? (
            <div className="space-y-3">
              {analytics.orderStatusBreakdown
                .sort((a, b) => b.count - a.count)
                .map(item => {
                  const meta = STATUS_META[item.status] || { label: item.status, color: 'text-slate-700', bg: 'bg-slate-100 border-slate-200' }
                  const pct = totalOrders > 0 ? (item.count / totalOrders) * 100 : 0
                  return (
                    <div key={item.status}>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border ${meta.bg} ${meta.color}`}>
                          {meta.label}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">{pct.toFixed(0)}%</span>
                          <span className="text-sm font-semibold text-slate-700 w-6 text-right">{item.count}</span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: {
                              PENDING: '#f59e0b', CONFIRMED: '#3b82f6', PROCESSING: '#a855f7',
                              SHIPPED: '#06b6d4', DELIVERED: '#10b981', CANCELLED: '#ef4444', RETURNED: '#94a3b8'
                            }[item.status] || '#94a3b8'
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ShoppingCart className="w-8 h-8 text-slate-200 mb-2" />
              <p className="text-sm text-slate-400">No orders in this period</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Category Revenue + Customer Segments ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Category Revenue */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">Revenue by Category</h2>
            <p className="text-xs text-slate-400 mt-0.5">Top categories by paid revenue</p>
          </div>
          {analytics.categoryRevenue.length > 0 ? (
            <div className="space-y-4">
              {analytics.categoryRevenue.map((cat, i) => {
                const pct = (cat.revenue / maxCategoryRev) * 100
                const colors = ['#3b82f6','#8b5cf6','#10b981','#f59e0b','#ef4444','#06b6d4']
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: colors[i % colors.length] }} />
                        <span className="text-sm font-medium text-slate-700 truncate max-w-[160px]">{cat.name}</span>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-xs text-slate-400">{cat.units} units</span>
                        <span className="text-sm font-semibold text-slate-800">{fmt(cat.revenue)} TND</span>
                      </div>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, background: colors[i % colors.length] }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Activity className="w-8 h-8 text-slate-200 mb-2" />
              <p className="text-sm text-slate-400">No category data in this period</p>
            </div>
          )}
        </div>

        {/* Customer Segments */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">Customer Segments</h2>
            <p className="text-xs text-slate-400 mt-0.5">All-time customer breakdown</p>
          </div>
          <div className="space-y-5">
            {analytics.customerSegments.map((seg, i) => {
              const colors = ['bg-gradient-to-r from-blue-500 to-blue-600', 'bg-gradient-to-r from-purple-500 to-purple-600']
              const dotColors = ['bg-blue-500', 'bg-purple-500']
              return (
                <div key={seg.type}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${dotColors[i % dotColors.length]}`} />
                      <span className="text-sm font-medium text-slate-700">{seg.type}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-400">{seg.count} customers</span>
                      <span className="text-sm font-semibold text-slate-700 w-12 text-right">
                        {seg.percentage.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${colors[i % colors.length]}`}
                      style={{ width: `${seg.percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          {/* Insights strip */}
          <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                <Globe className="w-4 h-4 text-blue-500" />
              </div>
              <div>
                <p className="text-xs text-slate-400">Top Region</p>
                <p className="text-sm font-semibold text-slate-800">{analytics.insights.topRegion}</p>
                <p className="text-xs text-slate-400">{analytics.insights.topRegionPercentage}% of customers</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-emerald-50 rounded-xl flex items-center justify-center flex-shrink-0">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <p className="text-xs text-slate-400">Best Category</p>
                <p className="text-sm font-semibold text-slate-800">{analytics.insights.bestCategory}</p>
                <p className="text-xs text-slate-400">by revenue</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-purple-50 rounded-xl flex items-center justify-center flex-shrink-0">
                <Activity className="w-4 h-4 text-purple-500" />
              </div>
              <div>
                <p className="text-xs text-slate-400">Est. Conversion</p>
                <p className="text-sm font-semibold text-slate-800">{analytics.insights.conversionRate}%</p>
                <p className="text-xs text-slate-400">visitor → order</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-amber-50 rounded-xl flex items-center justify-center flex-shrink-0">
                <Package className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <p className="text-xs text-slate-400">Top Product</p>
                <p className="text-sm font-semibold text-slate-800 truncate max-w-[100px]">
                  {analytics.topProducts[0]?.name || '—'}
                </p>
                <p className="text-xs text-slate-400">{analytics.topProducts[0]?.sales || 0} units sold</p>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
