"use client"

import { useState, useEffect } from 'react'
import {
  Package,
  Users,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  Eye,
  Plus,
  GraduationCap,
  MessageSquare,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Tag,
  FolderTree,
  Settings,
  RefreshCw,
  Minus,
} from 'lucide-react'
import { useRouter } from 'next/navigation'

interface DashboardStats {
  totalProducts: number
  totalUsers: number
  totalOrders: number
  revenue: number
  pendingStudentVerifications: number
  growth: {
    products: number
    users: number
    orders: number
    revenue: number
  }
  recentActivity: Array<{
    id: string
    description: string
    time: string
    type: string
  }>
}

function GrowthBadge({ value, suffix = '' }: { value: number; suffix?: string }) {
  if (value === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
        <Minus className="w-3 h-3" />
        No change
      </span>
    )
  }
  const positive = value > 0
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${positive ? 'text-emerald-600' : 'text-red-500'}`}>
      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {positive ? '+' : ''}{value}{suffix} this month
    </span>
  )
}

function StatCard({
  label,
  value,
  growth,
  growthSuffix,
  icon: Icon,
  accent,
}: {
  label: string
  value: string | number
  growth: number
  growthSuffix?: string
  icon: React.ElementType
  accent: string
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${accent}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <GrowthBadge value={growth} suffix={growthSuffix} />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
        <p className="text-sm text-slate-500 mt-0.5">{label}</p>
      </div>
    </div>
  )
}

function QuickAction({
  label,
  description,
  icon: Icon,
  accent,
  href,
  router,
}: {
  label: string
  description: string
  icon: React.ElementType
  accent: string
  href: string
  router: ReturnType<typeof useRouter>
}) {
  return (
    <button
      onClick={() => router.push(href)}
      className="group bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md hover:border-slate-200 transition-all duration-200 text-left w-full"
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${accent} group-hover:scale-105 transition-transform duration-200`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        <p className="text-xs text-slate-400 truncate">{description}</p>
      </div>
      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all duration-200 flex-shrink-0" />
    </button>
  )
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function AdminDashboard() {
  const router = useRouter()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date())

  const fetchStats = async () => {
    try {
      setIsLoading(true)
      setError('')
      const response = await fetch('/api/admin/dashboard')
      if (!response.ok) throw new Error('Failed to fetch dashboard data')
      const data = await response.json()
      setStats(data)
      setLastRefreshed(new Date())
    } catch (err) {
      console.error('Error fetching stats:', err)
      setError('Failed to load dashboard data')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { fetchStats() }, [])

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-sm text-slate-500">Loading dashboard…</p>
        </div>
      </div>
    )
  }

  if (error || !stats) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6 text-red-500" />
          </div>
          <p className="text-slate-700 font-medium">{error || 'Failed to load dashboard data'}</p>
          <button
            onClick={fetchStats}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-xl hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    )
  }

  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{today}</p>
          <h1 className="text-2xl font-bold text-slate-900">{getGreeting()}, Admin</h1>
          <p className="text-sm text-slate-500 mt-1">Here&apos;s what&apos;s happening with your store today.</p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <button
            onClick={fetchStats}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={() => router.push('/')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl hover:opacity-90 transition-opacity shadow-sm"
          >
            <Eye className="w-4 h-4" />
            View Store
          </button>
        </div>
      </div>

      {/* ── Alert banner ── */}
      {stats.pendingStudentVerifications > 0 && (
        <button
          onClick={() => router.push('/admin/student-verification')}
          className="w-full flex items-center justify-between gap-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-5 py-4 hover:bg-amber-100 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold">
                {stats.pendingStudentVerifications} student verification{stats.pendingStudentVerifications > 1 ? 's' : ''} pending
              </p>
              <p className="text-xs text-amber-600">Click to review and approve</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 flex-shrink-0" />
        </button>
      )}

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard
          label="Active Products"
          value={stats.totalProducts}
          growth={stats.growth.products}
          icon={Package}
          accent="bg-gradient-to-br from-blue-500 to-blue-600"
        />
        <StatCard
          label="Total Customers"
          value={stats.totalUsers}
          growth={stats.growth.users}
          icon={Users}
          accent="bg-gradient-to-br from-emerald-500 to-emerald-600"
        />
        <StatCard
          label="Total Orders"
          value={stats.totalOrders}
          growth={stats.growth.orders}
          icon={ShoppingCart}
          accent="bg-gradient-to-br from-purple-500 to-purple-600"
        />
        <StatCard
          label="Revenue (TND)"
          value={Number(stats.revenue).toLocaleString('en-TN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          growth={Number(Number(stats.growth.revenue).toFixed(2))}
          growthSuffix=" TND"
          icon={TrendingUp}
          accent="bg-gradient-to-br from-orange-500 to-orange-600"
        />
      </div>

      {/* ── Quick Actions + Recent Activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Quick Actions */}
        <div className="lg:col-span-1 space-y-3">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider px-1">Quick Actions</h2>
          <div className="space-y-2.5">
            <QuickAction
              label="Add Product"
              description="Create a new product listing"
              icon={Plus}
              accent="bg-gradient-to-br from-blue-500 to-blue-600"
              href="/admin/products"
              router={router}
            />
            <QuickAction
              label="View Orders"
              description="Manage and track orders"
              icon={ShoppingCart}
              accent="bg-gradient-to-br from-purple-500 to-purple-600"
              href="/admin/orders"
              router={router}
            />
            <QuickAction
              label="Customers"
              description="Browse customer accounts"
              icon={Users}
              accent="bg-gradient-to-br from-emerald-500 to-emerald-600"
              href="/admin/customers"
              router={router}
            />
            <QuickAction
              label="Promo Codes"
              description="Create & manage discounts"
              icon={Tag}
              accent="bg-gradient-to-br from-pink-500 to-pink-600"
              href="/admin/promo-codes"
              router={router}
            />
            <QuickAction
              label="Categories"
              description="Organise product categories"
              icon={FolderTree}
              accent="bg-gradient-to-br from-amber-500 to-amber-600"
              href="/admin/categories"
              router={router}
            />
            <QuickAction
              label="Analytics"
              description="View sales & traffic reports"
              icon={BarChart3}
              accent="bg-gradient-to-br from-cyan-500 to-cyan-600"
              href="/admin/analytics"
              router={router}
            />
            <QuickAction
              label="Settings"
              description="Configure store settings"
              icon={Settings}
              accent="bg-gradient-to-br from-slate-500 to-slate-600"
              href="/admin/settings"
              router={router}
            />
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between px-1 mb-3">
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Recent Messages</h2>
            {stats.recentActivity.length > 0 && (
              <button
                onClick={() => router.push('/admin/messages')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-50">
            {stats.recentActivity.length > 0 ? (
              stats.recentActivity.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-4 px-5 py-4 hover:bg-slate-50/60 transition-colors cursor-pointer"
                  onClick={() => router.push('/admin/messages')}
                >
                  <div className={`mt-0.5 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    activity.type === 'unread'
                      ? 'bg-blue-50'
                      : 'bg-slate-100'
                  }`}>
                    <MessageSquare className={`w-4 h-4 ${activity.type === 'unread' ? 'text-blue-500' : 'text-slate-400'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-snug ${activity.type === 'unread' ? 'font-semibold text-slate-800' : 'text-slate-600'}`}>
                      {activity.description}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {new Date(activity.time).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  {activity.type === 'unread' && (
                    <span className="mt-1.5 w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                  )}
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                  <MessageSquare className="w-6 h-6 text-slate-400" />
                </div>
                <p className="text-sm font-medium text-slate-500">No recent messages</p>
                <p className="text-xs text-slate-400 mt-1">New customer messages will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── System Status ── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm px-6 py-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">System Status</h2>
          <p className="text-xs text-slate-400">
            Last refreshed at {lastRefreshed.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          {[
            { label: 'Database', status: 'Online' },
            { label: 'API', status: 'Healthy' },
            { label: 'Store', status: 'Live' },
          ].map(({ label, status }) => (
            <div key={label} className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 rounded-xl border border-emerald-100">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs font-medium text-emerald-700">{label} — {status}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
