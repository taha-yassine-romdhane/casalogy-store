"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Package,
  Eye,
  Trash2,
  FileSpreadsheet,
  Ticket,
  Pencil,
  Search,
  Clock,
  Truck,
  CheckCircle2,
  Banknote,
  RefreshCw,
  Phone,
  MessageCircle,
  ArrowRight,
  User,
  MapPin,
  ImageIcon,
  X,
} from 'lucide-react'
import {
  PageContainer,
  PageHeader,
  Card,
  StatCard,
  LoadingState,
  ErrorState,
  EmptyState,
  Badge,
  Button,
  Field,
  inputClassName,
  TableWrapper,
  tableClassName,
  thClassName,
  tdClassName,
  Pagination,
  Modal,
  useToast,
  useConfirm,
  type BadgeTone,
} from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * Types (mirrors prisma/schema.prisma: Order, OrderItem, User, Address)
 * ------------------------------------------------------------------------- */

interface OrderItem {
  id: string
  productId: string
  variantId?: string | null
  quantity: number
  price: number | string
  colorName?: string | null
  sizeName?: string | null
  customization?: string | null
  isPreOrder?: boolean
  product: {
    id: string
    name: string
    slug: string
    sku?: string | null
    images?: { url: string; altText?: string | null }[]
  }
  variant?: {
    id: string
    quantity: number
    color: { colorName: string; colorCode: string }
    size: { name: string }
  } | null
}

interface Order {
  id: string
  orderNumber: string
  subtotal: number | string
  shippingCost: number | string
  discountAmount?: number | string | null
  total: number | string
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod?: string | null
  trackingNumber?: string | null
  notes?: string | null
  studentDiscount?: boolean
  promoCodeUsed?: string | null
  createdAt: string
  user: {
    firstName: string
    lastName: string
    email?: string | null
    phone?: string | null
  }
  address: {
    firstName?: string
    lastName?: string
    phone?: string
    address: string
    region: string
  }
  items: OrderItem[]
}

/* ---------------------------------------------------------------------------
 * Status maps — values MUST match prisma enums OrderStatus / PaymentStatus
 * ------------------------------------------------------------------------- */

type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED'
type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED'

const ORDER_STATUSES: { value: OrderStatus; label: string; tone: BadgeTone }[] = [
  { value: 'PENDING', label: 'Pending', tone: 'amber' },
  { value: 'CONFIRMED', label: 'Confirmed', tone: 'blue' },
  { value: 'PROCESSING', label: 'Processing', tone: 'violet' },
  { value: 'SHIPPED', label: 'Shipped', tone: 'sky' },
  { value: 'DELIVERED', label: 'Delivered', tone: 'green' },
  { value: 'CANCELLED', label: 'Cancelled', tone: 'red' },
  { value: 'RETURNED', label: 'Returned', tone: 'orange' },
]

const PAYMENT_STATUSES: { value: PaymentStatus; label: string; tone: BadgeTone }[] = [
  { value: 'PENDING', label: 'Unpaid', tone: 'amber' },
  { value: 'PAID', label: 'Paid', tone: 'green' },
  { value: 'FAILED', label: 'Failed', tone: 'red' },
  { value: 'REFUNDED', label: 'Refunded', tone: 'slate' },
]

const statusMeta = (s: string) => ORDER_STATUSES.find((o) => o.value === s) ?? { value: s, label: s, tone: 'slate' as BadgeTone }
const paymentMeta = (s: string) => PAYMENT_STATUSES.find((o) => o.value === s) ?? { value: s, label: s, tone: 'slate' as BadgeTone }

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH_ON_DELIVERY: 'Cash on delivery',
}

const PAGE_SIZE = 20

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

const toNumber = (v: number | string | null | undefined) => {
  if (v === null || v === undefined) return 0
  const n = typeof v === 'string' ? parseFloat(v) : v
  return Number.isFinite(n) ? n : 0
}
const formatPrice = (v: number | string | null | undefined) => `${toNumber(v).toFixed(2)} TND`
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const formatDateTime = (iso: string) =>
  `${formatDate(iso)}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
const itemCount = (o: Order) => o.items.reduce((n, i) => n + i.quantity, 0)
const customerName = (o: Order) => `${o.user.firstName} ${o.user.lastName}`.trim()

function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

/** The usual next step for each status, offered as a one-click button in the list. */
const NEXT_STEP: Partial<Record<OrderStatus, { status: OrderStatus; label: string; done: string }>> = {
  PENDING: { status: 'CONFIRMED', label: 'Confirm', done: 'confirmed' },
  CONFIRMED: { status: 'SHIPPED', label: 'Mark shipped', done: 'marked as shipped' },
  PROCESSING: { status: 'SHIPPED', label: 'Mark shipped', done: 'marked as shipped' },
  SHIPPED: { status: 'DELIVERED', label: 'Mark delivered', done: 'marked as delivered' },
}

/** Tunisian numbers are stored as 8 digits; WhatsApp needs the country code. */
function whatsappLink(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits.length === 8 ? `216${digits}` : digits}`
}

export default function OrdersPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  // filters
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounced(search)
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('')
  const [paymentFilter, setPaymentFilter] = useState<'' | PaymentStatus>('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)

  // detail modal
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftStatus, setDraftStatus] = useState<OrderStatus>('PENDING')
  const [draftPayment, setDraftPayment] = useState<PaymentStatus>('PENDING')
  const [updating, setUpdating] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [advancingId, setAdvancingId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const fetchOrders = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Failed to load orders (${res.status})`)
      }
      const data: Order[] = await res.json()
      setOrders(Array.isArray(data) ? data : [])
      setLoadError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load orders'
      if (mode === 'initial') setLoadError(message)
      else toast.error('Could not refresh orders', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchOrders('initial')
  }, [fetchOrders])

  // Keep the modal in sync with the freshest copy of the order
  const selectedOrder = useMemo(() => orders.find((o) => o.id === selectedId) ?? null, [orders, selectedId])

  const openOrder = (order: Order) => {
    setSelectedId(order.id)
    setDraftStatus(order.status)
    setDraftPayment(order.paymentStatus)
  }
  const closeOrder = () => {
    if (updating) return
    setSelectedId(null)
  }

  /* ------------------------------ stats ---------------------------------- */
  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'PENDING').length
    const inProgress = orders.filter((o) => ['CONFIRMED', 'PROCESSING', 'SHIPPED'].includes(o.status)).length
    const delivered = orders.filter((o) => o.status === 'DELIVERED').length
    const revenue = orders
      .filter((o) => !['CANCELLED', 'RETURNED'].includes(o.status) && o.paymentStatus !== 'REFUNDED')
      .reduce((sum, o) => sum + toNumber(o.total), 0)
    return { total: orders.length, pending, inProgress, delivered, revenue }
  }, [orders])

  /* ----------------------------- filtering ------------------------------- */
  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999`) : null
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false
      if (paymentFilter && o.paymentStatus !== paymentFilter) return false
      if (from || to) {
        const d = new Date(o.createdAt)
        if (from && d < from) return false
        if (to && d > to) return false
      }
      if (q) {
        const hay = [
          o.orderNumber,
          customerName(o),
          o.user.email ?? '',
          o.user.phone ?? '',
          o.address.phone ?? '',
          o.promoCodeUsed ?? '',
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [orders, debouncedSearch, statusFilter, paymentFilter, dateFrom, dateTo])

  const hasFilters = Boolean(search || statusFilter || paymentFilter || dateFrom || dateTo)
  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setPaymentFilter('')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter, paymentFilter, dateFrom, dateTo])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  /* ----------------------------- mutations ------------------------------- */

  const updateOrder = async (order: Order, status: OrderStatus, paymentStatus: PaymentStatus) => {
    const body: { status?: OrderStatus; paymentStatus?: PaymentStatus } = {}
    if (status !== order.status) body.status = status
    if (paymentStatus !== order.paymentStatus) body.paymentStatus = paymentStatus
    if (!body.status && !body.paymentStatus) return

    const res = await fetch(`/api/admin/orders/${order.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `Failed to update order (${res.status})`)
    const updated = data as Order
    setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)))
    setDraftStatus(updated.status)
    setDraftPayment(updated.paymentStatus)
  }

  /** One-click move to the next step of the usual flow, straight from the list. */
  const handleAdvance = async (order: Order) => {
    const next = NEXT_STEP[order.status]
    if (!next) return
    setAdvancingId(order.id)
    try {
      await updateOrder(order, next.status, order.paymentStatus)
      toast.success(`Order ${next.done}`, `${order.orderNumber} is now ${statusMeta(next.status).label.toLowerCase()}.`)
    } catch (err) {
      toast.error('Could not update order', err instanceof Error ? err.message : undefined)
    } finally {
      setAdvancingId(null)
    }
  }

  const handleSaveStatus = async () => {
    if (!selectedOrder) return
    const order = selectedOrder
    const statusChanged = draftStatus !== order.status
    const paymentChanged = draftPayment !== order.paymentStatus
    if (!statusChanged && !paymentChanged) return

    const isRisky =
      (statusChanged && (draftStatus === 'CANCELLED' || draftStatus === 'RETURNED')) ||
      (paymentChanged && draftPayment === 'REFUNDED')

    if (isRisky) {
      const parts: string[] = []
      if (statusChanged) parts.push(`order status to "${statusMeta(draftStatus).label}"`)
      if (paymentChanged) parts.push(`payment status to "${paymentMeta(draftPayment).label}"`)
      const releasing = ['CANCELLED', 'RETURNED']
      const restoresStock = statusChanged && releasing.includes(draftStatus) && !releasing.includes(order.status)
      const ok = await confirm({
        title: `Update order ${order.orderNumber}?`,
        description: `This will set the ${parts.join(' and ')}.${
          restoresStock ? ' The stock taken by this order will be returned to inventory.' : ''
        } The customer will see this change.`,
        confirmLabel: 'Yes, update',
        tone: 'danger',
        onConfirm: async () => {
          await updateOrder(order, draftStatus, draftPayment)
        },
      })
      if (ok) toast.success('Order updated', `${order.orderNumber} has been updated.`)
      return
    }

    setUpdating(true)
    try {
      await updateOrder(order, draftStatus, draftPayment)
      toast.success('Order updated', `${order.orderNumber} has been updated.`)
    } catch (err) {
      toast.error('Could not update order', err instanceof Error ? err.message : undefined)
    } finally {
      setUpdating(false)
    }
  }

  const handleDelete = async (order: Order) => {
    const ok = await confirm({
      title: `Delete order ${order.orderNumber}?`,
      description: `This permanently removes the order and its ${itemCount(order)} item(s). Unless the order was delivered, its stock is returned to inventory. This cannot be undone.`,
      confirmLabel: 'Delete order',
      tone: 'danger',
      onConfirm: async () => {
        setDeletingId(order.id)
        try {
          const res = await fetch(`/api/admin/orders/${order.id}`, { method: 'DELETE' })
          const data = await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(data.error || `Failed to delete order (${res.status})`)
          setOrders((prev) => prev.filter((o) => o.id !== order.id))
          if (selectedId === order.id) setSelectedId(null)
        } finally {
          setDeletingId(null)
        }
      },
    })
    if (ok) toast.success('Order deleted', `${order.orderNumber} was removed.`)
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const res = await fetch('/api/admin/orders/export')
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || `Export failed (${res.status})`)
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="?([^"]+)"?/)
      const filename = match?.[1] || `orders-export-${new Date().toISOString().split('T')[0]}.xlsx`
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      toast.success('Export ready', `${filename} has been downloaded.`)
    } catch (err) {
      toast.error('Could not export orders', err instanceof Error ? err.message : undefined)
    } finally {
      setExporting(false)
    }
  }

  /* ------------------------------ render --------------------------------- */

  const headerActions = (
    <>
      <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchOrders('refresh')} disabled={loading}>
        Refresh
      </Button>
      <Button icon={FileSpreadsheet} loading={exporting} onClick={handleExport} disabled={loading || orders.length === 0}>
        Export Excel
      </Button>
    </>
  )

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title="Orders" description="View and manage customer orders" actions={headerActions} />
        <LoadingState label="Loading orders…" />
      </PageContainer>
    )
  }

  if (loadError) {
    return (
      <PageContainer>
        <PageHeader title="Orders" description="View and manage customer orders" />
        <ErrorState title="Could not load orders" message={loadError} onRetry={() => fetchOrders('initial')} />
      </PageContainer>
    )
  }

  const draftDirty = selectedOrder ? draftStatus !== selectedOrder.status || draftPayment !== selectedOrder.paymentStatus : false

  return (
    <PageContainer>
      <PageHeader title="Orders" description="View and manage customer orders" actions={headerActions} />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total orders" value={stats.total} icon={Package} color="slate" onClick={clearFilters} />
        <StatCard
          label="Pending"
          value={stats.pending}
          icon={Clock}
          color="amber"
          hint="Awaiting confirmation"
          onClick={() => {
            clearFilters()
            setStatusFilter('PENDING')
          }}
        />
        <StatCard label="In progress" value={stats.inProgress} icon={Truck} color="blue" hint="Confirmed, processing or shipped" />
        <StatCard
          label="Delivered"
          value={stats.delivered}
          icon={CheckCircle2}
          color="emerald"
          onClick={() => {
            clearFilters()
            setStatusFilter('DELIVERED')
          }}
        />
        <StatCard
          label="Revenue"
          value={formatPrice(stats.revenue)}
          icon={Banknote}
          color="violet"
          hint="Excludes cancelled, returned and refunded"
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Filters */}
      <Card className="mb-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <Field label="Search" htmlFor="orders-search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                id="orders-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Order number, customer, email, phone…"
                className={`${inputClassName} pl-9`}
              />
            </div>
          </Field>
          <Field label="Order status" htmlFor="orders-status">
            <select
              id="orders-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | OrderStatus)}
              className={inputClassName}
            >
              <option value="">All statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Payment" htmlFor="orders-payment">
            <select
              id="orders-payment"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as '' | PaymentStatus)}
              className={inputClassName}
            >
              <option value="">All payments</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From" htmlFor="orders-from">
            <input id="orders-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} className={inputClassName} />
          </Field>
          <Field label="To" htmlFor="orders-to">
            <input id="orders-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} className={inputClassName} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            Showing <span className="font-medium text-ink">{filtered.length}</span> of{' '}
            <span className="font-medium text-ink">{orders.length}</span> orders
          </span>
          {hasFilters && (
            <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {/* Table */}
      <TableWrapper>
        <table className={tableClassName}>
          <thead>
            <tr>
              <th className={thClassName}>Order</th>
              <th className={thClassName}>Customer</th>
              <th className={thClassName}>Date</th>
              <th className={`${thClassName} text-right`}>Items</th>
              <th className={`${thClassName} text-right`}>Total</th>
              <th className={thClassName}>Status</th>
              <th className={thClassName}>Payment</th>
              <th className={`${thClassName} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-0">
                  {orders.length === 0 ? (
                    <EmptyState
                      icon={Package}
                      title="No orders yet"
                      description="Orders will appear here once customers start placing them."
                    />
                  ) : (
                    <EmptyState
                      icon={Search}
                      title="No orders match your filters"
                      description="Try a different search term, status or date range."
                      action={
                        <Button variant="secondary" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      }
                    />
                  )}
                </td>
              </tr>
            ) : (
              pageRows.map((order) => {
                const st = statusMeta(order.status)
                const pm = paymentMeta(order.paymentStatus)
                const hasCustomization = order.items.some((i) => i.customization)
                return (
                  <tr
                    key={order.id}
                    className="cursor-pointer transition-colors hover:bg-[#f6f7f4]"
                    onClick={() => openOrder(order)}
                  >
                    <td className={`${tdClassName} whitespace-nowrap`}>
                      <span className="font-mono text-sm font-semibold text-ink">{order.orderNumber}</span>
                      {order.promoCodeUsed && (
                        <div className="mt-1 flex items-center gap-1 text-xs text-pine">
                          <Ticket className="h-3 w-3" />
                          <span className="font-mono">{order.promoCodeUsed}</span>
                        </div>
                      )}
                    </td>
                    <td className={tdClassName}>
                      <div className="font-medium text-ink">{customerName(order) || '—'}</div>
                      <div className="text-xs text-muted">{order.address.phone || order.user.phone || order.user.email || '—'}</div>
                      {order.items.some((i) => i.isPreOrder) && (
                        <Badge tone="blue" className="mt-1">
                          Pre-order
                        </Badge>
                      )}
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-muted`}>{formatDateTime(order.createdAt)}</td>
                    <td className={`${tdClassName} whitespace-nowrap text-right`}>
                      {itemCount(order)}
                      {hasCustomization && (
                        <div className="mt-1 flex items-center justify-end gap-1 text-xs text-pine">
                          <Pencil className="h-3 w-3" />
                          Custom
                        </div>
                      )}
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-right font-semibold text-ink`}>{formatPrice(order.total)}</td>
                    <td className={tdClassName}>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                    <td className={tdClassName}>
                      <Badge tone={pm.tone}>{pm.label}</Badge>
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-right`} onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {NEXT_STEP[order.status] && (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={ArrowRight}
                            loading={advancingId === order.id}
                            onClick={() => handleAdvance(order)}
                          >
                            {NEXT_STEP[order.status]!.label}
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" icon={Eye} onClick={() => openOrder(order)} aria-label={`View order ${order.orderNumber}`}>
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => handleDelete(order)}
                          loading={deletingId === order.id}
                          aria-label={`Delete order ${order.orderNumber}`}
                        >
                          {deletingId === order.id ? null : <Trash2 className="h-4 w-4" />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        <Pagination page={currentPage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </TableWrapper>

      {/* Detail modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={closeOrder}
        size="xl"
        locked={updating}
        title={selectedOrder ? `Order ${selectedOrder.orderNumber}` : ''}
        description={selectedOrder ? `Placed on ${formatDateTime(selectedOrder.createdAt)}` : undefined}
        footer={
          selectedOrder && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                icon={Trash2}
                onClick={() => handleDelete(selectedOrder)}
                disabled={updating}
              >
                Delete order
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={closeOrder} disabled={updating}>
                  Close
                </Button>
                <Button onClick={handleSaveStatus} loading={updating} disabled={!draftDirty}>
                  Save changes
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedOrder && (
          <div className="space-y-6">
            {/* Status row */}
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusMeta(selectedOrder.status).tone}>{statusMeta(selectedOrder.status).label}</Badge>
              <Badge tone={paymentMeta(selectedOrder.paymentStatus).tone}>Payment: {paymentMeta(selectedOrder.paymentStatus).label}</Badge>
              {selectedOrder.paymentMethod && (
                <Badge tone="slate">{PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod] ?? selectedOrder.paymentMethod}</Badge>
              )}
              {selectedOrder.studentDiscount && <Badge tone="sky">Student discount</Badge>}
              {selectedOrder.trackingNumber && (
                <Badge tone="slate">
                  Tracking: <span className="font-mono">{selectedOrder.trackingNumber}</span>
                </Badge>
              )}
            </div>

            {/* Customer + address */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-line bg-[#f6f7f4] p-4">
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                  <User className="h-4 w-4 text-muted" />
                  Customer
                </h4>
                <dl className="space-y-1 text-sm text-ink">
                  <div>
                    <dt className="sr-only">Name</dt>
                    <dd className="font-medium text-ink">{customerName(selectedOrder) || '—'}</dd>
                  </div>
                  {selectedOrder.user.email && <dd className="break-all">{selectedOrder.user.email}</dd>}
                  {(() => {
                    const phone = selectedOrder.address.phone || selectedOrder.user.phone
                    if (!phone) return null
                    return (
                      <dd className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="font-mono">{phone}</span>
                        <a
                          href={`tel:${phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1 rounded-full border border-field bg-white px-2.5 py-1 text-xs text-ink hover:border-ink"
                        >
                          <Phone className="h-3 w-3" /> Call
                        </a>
                        <a
                          href={whatsappLink(phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#cae1d6] bg-[#edf7f2] px-2.5 py-1 text-xs text-pine hover:border-pine"
                        >
                          <MessageCircle className="h-3 w-3" /> WhatsApp
                        </a>
                      </dd>
                    )
                  })()}
                </dl>
              </div>
              <div className="rounded-lg border border-line bg-[#f6f7f4] p-4">
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                  <MapPin className="h-4 w-4 text-muted" />
                  Shipping address
                </h4>
                <div className="space-y-1 text-sm text-ink">
                  {(selectedOrder.address.firstName || selectedOrder.address.lastName) && (
                    <p className="font-medium text-ink">
                      {selectedOrder.address.firstName} {selectedOrder.address.lastName}
                    </p>
                  )}
                  <p>{selectedOrder.address.address}</p>
                  <p>{selectedOrder.address.region}</p>
                  {selectedOrder.address.phone && <p>{selectedOrder.address.phone}</p>}
                </div>
              </div>
            </div>

            {/* Items */}
            <div>
              <h4 className="mb-2 text-sm font-semibold text-ink">Items ({itemCount(selectedOrder)})</h4>
              <ul className="divide-y divide-line rounded-lg border border-line">
                {selectedOrder.items.map((item) => {
                  const img = item.product.images?.[0]
                  const color = item.variant?.color.colorName ?? item.colorName
                  const colorCode = item.variant?.color.colorCode
                  const size = item.variant?.size.name ?? item.sizeName
                  const lineTotal = toNumber(item.price) * item.quantity
                  return (
                    <li key={item.id} className="flex gap-3 p-3">
                      <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-mist">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img.url} alt={img.altText ?? item.product.name} className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-subtle" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">{item.product.name}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                              {item.product.sku && <span className="font-mono">{item.product.sku}</span>}
                              {color && (
                                <span className="inline-flex items-center gap-1">
                                  {colorCode && <span className="inline-block h-3 w-3 rounded-full border border-field" style={{ backgroundColor: colorCode }} />}
                                  {color}
                                </span>
                              )}
                              {size && <span>Size {size}</span>}
                              {!color && !size && <span className="text-amber-700">No variant recorded</span>}
                              {item.isPreOrder && <Badge tone="blue">Pre-order</Badge>}
                            </p>
                          </div>
                          <div className="whitespace-nowrap text-right text-sm">
                            <p className="font-semibold text-ink">{formatPrice(lineTotal)}</p>
                            <p className="text-xs text-muted">
                              {item.quantity} × {formatPrice(item.price)}
                            </p>
                          </div>
                        </div>
                        {item.variant && !item.isPreOrder && (
                          <p className="mt-1 text-xs text-muted">
                            Current stock:{' '}
                            <span className={item.variant.quantity < 10 ? 'font-medium text-red-600' : item.variant.quantity < 20 ? 'font-medium text-amber-700' : 'text-ink'}>
                              {item.variant.quantity}
                            </span>
                          </p>
                        )}
                        {item.customization && (
                          <div className="mt-2 flex items-start gap-1.5 rounded-md border border-[#cae1d6] bg-[#edf7f2] p-2 text-xs text-ink">
                            <Pencil className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-pine" />
                            <div>
                              <span className="font-medium">Customization: </span>
                              {item.customization}
                            </div>
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Totals */}
            <div className="rounded-lg border border-line bg-[#f6f7f4] p-4">
              <dl className="space-y-1.5 text-sm text-ink">
                <div className="flex justify-between">
                  <dt>Subtotal</dt>
                  <dd>{formatPrice(selectedOrder.subtotal)}</dd>
                </div>
                {toNumber(selectedOrder.discountAmount) > 0 && (
                  <div className="flex justify-between text-pine">
                    <dt className="flex items-center gap-1.5">
                      <Ticket className="h-4 w-4" />
                      Discount
                      {selectedOrder.promoCodeUsed && (
                        <span className="rounded bg-[#e6f0ec] px-1.5 py-0.5 font-mono text-xs">{selectedOrder.promoCodeUsed}</span>
                      )}
                    </dt>
                    <dd>-{formatPrice(selectedOrder.discountAmount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt>Shipping</dt>
                  <dd>{formatPrice(selectedOrder.shippingCost)}</dd>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
                  <dt>Total</dt>
                  <dd>{formatPrice(selectedOrder.total)}</dd>
                </div>
              </dl>
            </div>

            {selectedOrder.notes && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <span className="font-medium">Notes: </span>
                {selectedOrder.notes}
              </div>
            )}

            {/* Status change */}
            <div className="rounded-lg border border-line p-4">
              <h4 className="mb-3 text-sm font-semibold text-ink">Update status</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Order status"
                  htmlFor="order-status"
                  hint={
                    ['CANCELLED', 'RETURNED'].includes(draftStatus) && !['CANCELLED', 'RETURNED'].includes(selectedOrder.status)
                      ? 'This returns the order\'s stock to inventory.'
                      : ['CANCELLED', 'RETURNED'].includes(selectedOrder.status) && !['CANCELLED', 'RETURNED'].includes(draftStatus)
                        ? 'Re-opening takes the items out of stock again.'
                        : 'Stock was taken when the customer placed the order.'
                  }
                >
                  <select
                    id="order-status"
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                    className={inputClassName}
                    disabled={updating}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Payment status" htmlFor="order-payment">
                  <select
                    id="order-payment"
                    value={draftPayment}
                    onChange={(e) => setDraftPayment(e.target.value as PaymentStatus)}
                    className={inputClassName}
                    disabled={updating}
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {draftDirty && <p className="mt-2 text-xs text-muted">Unsaved changes — click “Save changes” to apply.</p>}
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  )
}
