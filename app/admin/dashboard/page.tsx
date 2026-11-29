"use client"

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Package,
  Users,
  ShoppingCart,
  TrendingUp,
  GraduationCap,
  Mail,
  Clock,
  Activity,
  ArrowRight,
  Plus,
  ChevronRight,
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
  Button,
} from '@/components/admin/ui'

interface MonthTotals {
  products: number
  users: number
  orders: number
  revenue: number
}

interface ActivityItem {
  id: string
  kind: 'message' | 'order'
  title: string
  detail: string
  time: string
  href: string
  highlight: boolean
}

interface DashboardStats {
  totalProducts: number
  totalUsers: number
  totalOrders: number
  revenue: number
  pendingStudentVerifications: number
  pendingOrders: number
  unreadMessages: number
  outOfStockProducts?: number
  lowStockVariants?: number
  productsWithoutCost?: number
  thisMonth: MonthTotals
  lastMonth: MonthTotals
  recentActivity: ActivityItem[]
}

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const formatMoney = (n: number) => `${n.toFixed(2)} TND`

const quickActions = [
  { href: '/admin/products', label: 'Manage products', icon: Package },
  { href: '/admin/orders', label: 'Manage orders', icon: ShoppingCart },
  { href: '/admin/customers', label: 'View customers', icon: Users },
  { href: '/admin/analytics', label: 'Open analytics', icon: TrendingUp },
]

const quickActionClassName =
  'inline-flex h-10 w-full items-center gap-2 rounded-lg border border-field bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-[#f6f7f4] focus:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2'

export default function AdminDashboard() {
  const router = useRouter()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchStats = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/dashboard')
      if (!response.ok) throw new Error('Failed to fetch dashboard data')
      const data: DashboardStats = await response.json()
      setStats(data)
    } catch (err) {
      console.error('Error fetching stats:', err)
      setError('Failed to load dashboard data')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  if (isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading dashboard…" />
      </PageContainer>
    )
  }

  if (error || !stats) {
    return (
      <PageContainer>
        <ErrorState title="Could not load the dashboard" message={error || 'Failed to load dashboard data'} onRetry={fetchStats} />
      </PageContainer>
    )
  }

  const attentionItems = [
    {
      key: 'verifications',
      label: 'Pending student verifications',
      value: stats.pendingStudentVerifications,
      href: '/admin/student-verification',
      icon: GraduationCap,
      color: 'amber' as const,
    },
    {
      key: 'orders',
      label: 'Pending orders',
      value: stats.pendingOrders,
      href: '/admin/orders',
      icon: Clock,
      color: 'blue' as const,
    },
    {
      key: 'messages',
      label: 'Unread messages',
      value: stats.unreadMessages,
      href: '/admin/messages',
      icon: Mail,
      color: 'violet' as const,
    },
    {
      key: 'out-of-stock',
      label: 'Products out of stock',
      value: stats.outOfStockProducts ?? 0,
      href: '/admin/products',
      icon: Package,
      color: 'rose' as const,
    },
    {
      key: 'low-stock',
      label: 'Sizes with 5 or fewer left',
      value: stats.lowStockVariants ?? 0,
      href: '/admin/products',
      icon: Package,
      color: 'amber' as const,
    },
    {
      key: 'no-cost',
      label: 'Products with no cost set (profit is incomplete)',
      value: stats.productsWithoutCost ?? 0,
      href: '/admin/products',
      icon: Package,
      color: 'slate' as const,
    },
  ]

  return (
    <PageContainer>
      <PageHeader
        title="Dashboard"
        description="Overview of your store: catalogue, customers, orders and revenue."
        actions={
          <>
            <Button variant="secondary" icon={Plus} onClick={() => router.push('/admin/products')}>
              Add product
            </Button>
            <Button icon={ShoppingCart} onClick={() => router.push('/admin/orders')}>
              View orders
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active products"
          value={stats.totalProducts}
          icon={Package}
          color="blue"
          trend={stats.thisMonth.products}
          trendLabel="added this month"
          onClick={() => router.push('/admin/products')}
        />
        <StatCard
          label="Customers"
          value={stats.totalUsers}
          icon={Users}
          color="emerald"
          trend={stats.thisMonth.users}
          trendLabel="joined this month"
          onClick={() => router.push('/admin/customers')}
        />
        <StatCard
          label="Orders"
          value={stats.totalOrders}
          icon={ShoppingCart}
          color="violet"
          trend={stats.thisMonth.orders}
          trendLabel="this month"
          onClick={() => router.push('/admin/orders')}
        />
        <StatCard
          label="Revenue (paid)"
          value={formatMoney(stats.revenue)}
          icon={TrendingUp}
          color="amber"
          trend={stats.thisMonth.revenue}
          trendLabel="TND this month"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent activity */}
        <Card padded={false} className="lg:col-span-2">
          <CardHeader
            title="Recent activity"
            description="Latest orders and contact messages"
            className="mb-0 border-b border-line px-5 py-4 sm:px-6"
            actions={
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
              >
                All orders
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          {stats.recentActivity.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity yet"
              description="New orders and customer messages will show up here as they arrive."
              action={
                <Button variant="secondary" onClick={() => router.push('/admin/products')}>
                  Manage products
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {stats.recentActivity.map((item) => {
                const Icon = item.kind === 'order' ? ShoppingCart : Mail
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-[#f6f7f4] sm:px-6"
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${
                          item.kind === 'order' ? 'bg-violet-50 text-violet-600' : 'bg-sky-50 text-sky-600'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                          {item.highlight && (
                            <Badge tone={item.kind === 'order' ? 'amber' : 'red'}>
                              {item.kind === 'order' ? 'Pending' : 'Unread'}
                            </Badge>
                          )}
                        </div>
                        <p className="truncate text-sm text-muted">{item.detail}</p>
                      </div>
                      <span className="flex-shrink-0 whitespace-nowrap text-xs text-subtle">{formatDateTime(item.time)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        {/* Needs attention + quick actions */}
        <div className="space-y-6">
          <Card padded={false}>
            <CardHeader title="Needs attention" className="mb-0 border-b border-line px-5 py-4" />
            <ul className="divide-y divide-line">
              {attentionItems.map((item) => {
                const Icon = item.icon
                const active = item.value > 0
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-[#f6f7f4]"
                    >
                      <div
                        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? item.color === 'amber'
                              ? 'bg-amber-50 text-amber-600'
                              : item.color === 'blue'
                                ? 'bg-[#edf7f2] text-pine'
                                : 'bg-violet-50 text-violet-600'
                            : 'bg-mist text-subtle'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-ink">{item.label}</p>
                        <p className="text-xs text-muted">{active ? 'Requires review' : 'All clear'}</p>
                      </div>
                      <span className={`text-lg font-bold tabular-nums ${active ? 'text-ink' : 'text-subtle'}`}>
                        {item.value}
                      </span>
                      <ChevronRight className="h-4 w-4 flex-shrink-0 text-subtle" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Quick actions" />
            <div className="grid grid-cols-1 gap-2">
              {quickActions.map((action) => {
                const Icon = action.icon
                return (
                  <Link key={action.href} href={action.href} className={quickActionClassName}>
                    <Icon className="h-4 w-4 text-muted" />
                    {action.label}
                  </Link>
                )
              })}
            </div>
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}
