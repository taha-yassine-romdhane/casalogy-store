"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Users,
  Search,
  Eye,
  Pencil,
  Trash2,
  Mail,
  Phone,
  MapPin,
  ShoppingBag,
  UserCheck,
  UserX,
  UserPlus,
  GraduationCap,
  X,
  RefreshCw,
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
  labelClassName,
  TableWrapper,
  tableClassName,
  thClassName,
  tdClassName,
  Pagination,
  Modal,
  useToast,
  useConfirm,
} from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * Types (mirrors app/api/admin/customers/route.ts + prisma User model)
 * ------------------------------------------------------------------------- */

interface CustomerOrder {
  id: string
  orderNumber: string
  total: number
  status: string
  createdAt: string
}

interface CustomerAddress {
  id: string
  firstName: string
  lastName: string
  phone: string
  address: string
  region: string
  isDefault: boolean
}

interface Customer {
  id: string
  firstName: string
  lastName: string
  /** User.email is nullable in the schema. */
  email: string | null
  phone: string
  address: string
  region: string
  faculty: string
  isActive: boolean
  isVerified: boolean
  isStudent: boolean
  studentVerified: boolean
  totalOrders: number
  totalSpent: number
  lastOrderDate: string | null
  registeredAt: string
  recentOrders?: CustomerOrder[]
  addresses?: CustomerAddress[]
}

interface CustomerStats {
  totalCustomers: number
  activeCustomers: number
  studentCustomers: number
  verifiedCustomers: number
}

type StatusFilter = '' | 'active' | 'inactive' | 'verified' | 'unverified'
type TypeFilter = '' | 'student' | 'student-verified' | 'student-pending' | 'professional'

const PAGE_SIZE = 20

const REGIONS: { value: string; label: string }[] = [
  { value: 'tunis', label: 'Tunis' },
  { value: 'ariana', label: 'Ariana' },
  { value: 'ben-arous', label: 'Ben Arous' },
  { value: 'manouba', label: 'Manouba' },
  { value: 'nabeul', label: 'Nabeul' },
  { value: 'zaghouan', label: 'Zaghouan' },
  { value: 'bizerte', label: 'Bizerte' },
  { value: 'beja', label: 'Béja' },
  { value: 'jendouba', label: 'Jendouba' },
  { value: 'kef', label: 'Le Kef' },
  { value: 'siliana', label: 'Siliana' },
  { value: 'kairouan', label: 'Kairouan' },
  { value: 'kasserine', label: 'Kasserine' },
  { value: 'sidi-bouzid', label: 'Sidi Bouzid' },
  { value: 'sousse', label: 'Sousse' },
  { value: 'monastir', label: 'Monastir' },
  { value: 'mahdia', label: 'Mahdia' },
  { value: 'sfax', label: 'Sfax' },
  { value: 'gafsa', label: 'Gafsa' },
  { value: 'tozeur', label: 'Tozeur' },
  { value: 'kebili', label: 'Kébili' },
  { value: 'gabes', label: 'Gabès' },
  { value: 'medenine', label: 'Médenine' },
  { value: 'tataouine', label: 'Tataouine' },
]

const REGION_LABELS = Object.fromEntries(REGIONS.map((r) => [r.value, r.label])) as Record<string, string>

const ORDER_STATUS_TONE: Record<string, 'slate' | 'green' | 'red' | 'amber' | 'blue' | 'violet' | 'sky' | 'orange'> = {
  PENDING: 'amber',
  CONFIRMED: 'blue',
  PROCESSING: 'violet',
  SHIPPED: 'sky',
  DELIVERED: 'green',
  CANCELLED: 'red',
  RETURNED: 'orange',
}

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

const formatCurrency = (amount: number) => `${amount.toFixed(2)} TND`

const formatDate = (value: string | null | undefined) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

const regionLabel = (slug: string) => (slug ? REGION_LABELS[slug] ?? slug : '—')

const fullName = (c: Pick<Customer, 'firstName' | 'lastName'>) => `${c.firstName} ${c.lastName}`.trim()

const initials = (c: Pick<Customer, 'firstName' | 'lastName'>) =>
  `${c.firstName?.[0] ?? ''}${c.lastName?.[0] ?? ''}`.toUpperCase() || '?'

const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase()

function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

function Avatar({ customer, size = 'md' }: { customer: Pick<Customer, 'firstName' | 'lastName' | 'isActive'>; size?: 'md' | 'lg' }) {
  return (
    <div
      aria-hidden
      className={
        size === 'lg'
          ? 'flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-ink text-base font-semibold text-white'
          : `flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
              customer.isActive ? 'bg-ink text-white' : 'bg-stone text-muted'
            }`
      }
    >
      {initials(customer)}
    </div>
  )
}

function CustomerBadges({ customer, compact = false }: { customer: Customer; compact?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone={customer.isActive ? 'green' : 'red'}>{customer.isActive ? 'Active' : 'Inactive'}</Badge>
      {!compact && <Badge tone={customer.isVerified ? 'blue' : 'slate'}>{customer.isVerified ? 'Verified' : 'Unverified'}</Badge>}
      {customer.isStudent && (
        <Badge tone={customer.studentVerified ? 'violet' : 'amber'}>
          <GraduationCap className="h-3 w-3" />
          {customer.studentVerified ? 'Student' : 'Student · pending'}
        </Badge>
      )}
    </div>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-0.5 text-sm text-ink">{children}</div>
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

const EMPTY_STATS: CustomerStats = { totalCustomers: 0, activeCustomers: 0, studentCustomers: 0, verifiedCustomers: 0 }

interface EditForm {
  firstName: string
  lastName: string
  email: string
  phone: string
  address: string
  region: string
  isVerified: boolean
}

const EMPTY_FORM: EditForm = { firstName: '', lastName: '', email: '', phone: '', address: '', region: '', isVerified: false }

export default function CustomersPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [stats, setStats] = useState<CustomerStats>(EMPTY_STATS)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim().toLowerCase(), 300)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('')
  const [page, setPage] = useState(1)

  const [viewing, setViewing] = useState<Customer | null>(null)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState<EditForm>(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof EditForm, string>>>({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const fetchCustomers = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch('/api/admin/customers', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Request failed (${res.status})`)
      }
      setCustomers(Array.isArray(data.customers) ? data.customers : [])
      setStats(data.stats ?? EMPTY_STATS)
      setLoadError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load customers'
      if (mode === 'initial') setLoadError(message)
      else toast.error('Could not refresh customers', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    fetchCustomers('initial')
  }, [fetchCustomers])

  // Keep the open modals in sync with fresh data after a mutation.
  useEffect(() => {
    if (viewing) {
      const fresh = customers.find((c) => c.id === viewing.id)
      if (fresh && fresh !== viewing) setViewing(fresh)
    }
  }, [customers, viewing])

  /* ----- derived ----- */

  const newThisMonth = useMemo(() => {
    const now = new Date()
    return customers.filter((c) => {
      const d = new Date(c.registeredAt)
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    }).length
  }, [customers])

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (search) {
        const hay = `${c.firstName} ${c.lastName} ${c.email ?? ''} ${c.phone}`.toLowerCase()
        if (!hay.includes(search)) return false
      }
      if (statusFilter === 'active' && !c.isActive) return false
      if (statusFilter === 'inactive' && c.isActive) return false
      if (statusFilter === 'verified' && !c.isVerified) return false
      if (statusFilter === 'unverified' && c.isVerified) return false
      if (typeFilter === 'student' && !c.isStudent) return false
      if (typeFilter === 'student-verified' && !(c.isStudent && c.studentVerified)) return false
      if (typeFilter === 'student-pending' && !(c.isStudent && !c.studentVerified)) return false
      if (typeFilter === 'professional' && c.isStudent) return false
      return true
    })
  }, [customers, search, statusFilter, typeFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, typeFilter])

  const hasFilters = Boolean(searchInput || statusFilter || typeFilter)
  const clearFilters = () => {
    setSearchInput('')
    setStatusFilter('')
    setTypeFilter('')
  }

  /* ----- actions ----- */

  const openEdit = (c: Customer) => {
    setEditing(c)
    setFormErrors({})
    setForm({
      firstName: c.firstName,
      lastName: c.lastName,
      email: c.email ?? '',
      phone: c.phone,
      address: c.address,
      region: c.region,
      isVerified: c.isVerified,
    })
  }

  const updateField = <K extends keyof EditForm>(key: K, value: EditForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setFormErrors((e) => (e[key] ? { ...e, [key]: undefined } : e))
  }

  const validate = (f: EditForm) => {
    const errors: Partial<Record<keyof EditForm, string>> = {}
    if (!f.firstName.trim()) errors.firstName = 'First name is required'
    if (!f.lastName.trim()) errors.lastName = 'Last name is required'
    if (!f.email.trim()) errors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errors.email = 'Enter a valid email address'
    return errors
  }

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const errors = validate(form)
    setFormErrors(errors)
    if (Object.keys(errors).length) return

    setSaving(true)
    try {
      const res = await fetch('/api/admin/customers/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: editing.id, ...form }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        const message = data.error || `Request failed (${res.status})`
        if (res.status === 409) setFormErrors({ email: message })
        throw new Error(message)
      }
      toast.success('Customer updated', `${form.firstName} ${form.lastName}`.trim())
      setEditing(null)
      await fetchCustomers()
    } catch (err) {
      toast.error('Could not update customer', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (c: Customer) => {
    const deactivating = c.isActive
    const ok = await confirm({
      title: deactivating ? `Deactivate ${fullName(c)}?` : `Reactivate ${fullName(c)}?`,
      description: deactivating
        ? 'The account will be marked inactive in the admin. This does not block the customer from signing in or ordering. Their orders and data are kept, and the account can be reactivated at any time.'
        : 'The account will be marked active again.',
      confirmLabel: deactivating ? 'Deactivate' : 'Reactivate',
      tone: deactivating ? 'danger' : 'default',
      onConfirm: async () => {
        setBusyId(c.id)
        try {
          const res = await fetch('/api/admin/customers/deactivate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ customerId: c.id }),
          })
          const data = await res.json().catch(() => ({}))
          if (!res.ok || !data.success) throw new Error(data.error || `Request failed (${res.status})`)
        } finally {
          setBusyId(null)
        }
      },
    }).catch((err: unknown) => {
      toast.error('Could not update account status', err instanceof Error ? err.message : undefined)
      return false
    })
    if (!ok) return
    toast.success(deactivating ? 'Account deactivated' : 'Account reactivated', fullName(c))
    await fetchCustomers()
  }

  const deleteCustomer = async (c: Customer) => {
    const hasOrders = c.totalOrders > 0
    const ok = await confirm({
      title: `Delete ${fullName(c)} permanently?`,
      description: hasOrders
        ? `This customer has ${c.totalOrders} order${c.totalOrders === 1 ? '' : 's'} on record. The server refuses to delete an account that still has orders, so this will most likely fail — deactivate the account instead. You can still try; the error will be shown here.`
        : `This permanently removes the customer account (${c.email ?? 'no email'}) together with their cart, reviews and saved addresses. This cannot be undone.`,
      confirmLabel: 'Delete permanently',
      tone: 'danger',
      onConfirm: async () => {
        setBusyId(c.id)
        try {
          const res = await fetch('/api/admin/customers', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ customerId: c.id }),
          })
          const data = await res.json().catch(() => ({}))
          if (!res.ok || !data.success) {
            if (hasOrders && res.status === 500) {
              throw new Error('This account could not be deleted because it still has orders. Deactivate it instead.')
            }
            throw new Error(data.error || `Request failed (${res.status})`)
          }
        } finally {
          setBusyId(null)
        }
      },
    }).catch((err: unknown) => {
      toast.error('Could not delete customer', err instanceof Error ? err.message : undefined)
      return false
    })
    if (!ok) return
    toast.success('Customer deleted', fullName(c))
    if (viewing?.id === c.id) setViewing(null)
    if (editing?.id === c.id) setEditing(null)
    await fetchCustomers()
  }

  /* ----- render ----- */

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title="Customers" description="Manage customer accounts and information" />
        <LoadingState label="Loading customers…" />
      </PageContainer>
    )
  }

  if (loadError) {
    return (
      <PageContainer>
        <PageHeader title="Customers" description="Manage customer accounts and information" />
        <ErrorState title="Could not load customers" message={loadError} onRetry={() => fetchCustomers('initial')} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Customers"
        description="Manage customer accounts and information"
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchCustomers()}>
            Refresh
          </Button>
        }
      />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total customers" value={stats.totalCustomers} icon={Users} color="slate" onClick={clearFilters} />
        <StatCard
          label="Active"
          value={stats.activeCustomers}
          icon={UserCheck}
          color="emerald"
          hint={`${stats.totalCustomers - stats.activeCustomers} inactive`}
          onClick={() => setStatusFilter('active')}
        />
        <StatCard
          label="Students"
          value={stats.studentCustomers}
          icon={GraduationCap}
          color="violet"
          hint={`${customers.filter((c) => c.isStudent && !c.studentVerified).length} awaiting verification`}
          onClick={() => setTypeFilter('student')}
        />
        <StatCard label="New this month" value={newThisMonth} icon={UserPlus} color="blue" hint="Registered since the 1st" />
      </div>

      {/* Toolbar */}
      <Card className="mb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <Field label="Search" htmlFor="customer-search" className="flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                id="customer-search"
                type="search"
                placeholder="Name, email or phone…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className={`${inputClassName} pl-9`}
              />
            </div>
          </Field>
          <Field label="Status" htmlFor="customer-status" className="lg:w-44">
            <select
              id="customer-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className={inputClassName}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="verified">Verified</option>
              <option value="unverified">Unverified</option>
            </select>
          </Field>
          <Field label="Type" htmlFor="customer-type" className="lg:w-48">
            <select
              id="customer-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              className={inputClassName}
            >
              <option value="">All types</option>
              <option value="professional">Professional</option>
              <option value="student">Student (all)</option>
              <option value="student-verified">Student · verified</option>
              <option value="student-pending">Student · pending</option>
            </select>
          </Field>
          {hasFilters && (
            <Button variant="ghost" icon={X} onClick={clearFilters} className="lg:mb-0">
              Clear filters
            </Button>
          )}
        </div>
        <p className="mt-3 text-sm text-muted">
          Showing <span className="font-medium text-ink">{filtered.length}</span> of{' '}
          <span className="font-medium text-ink">{customers.length}</span> customers
          {hasFilters && ' (filtered)'}
        </p>
      </Card>

      {/* Table */}
      <TableWrapper>
        <table className={tableClassName}>
          <thead>
            <tr>
              <th className={thClassName}>Customer</th>
              <th className={thClassName}>Contact</th>
              <th className={thClassName}>Region</th>
              <th className={thClassName}>Orders</th>
              <th className={`${thClassName} text-right`}>Total spent</th>
              <th className={thClassName}>Joined</th>
              <th className={thClassName}>Status</th>
              <th className={`${thClassName} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-white">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-0">
                  <EmptyState
                    icon={Users}
                    title={hasFilters ? 'No customers match your filters' : 'No customers yet'}
                    description={
                      hasFilters
                        ? 'Try a different search term or clear the filters.'
                        : 'Customers will appear here as soon as they create an account on the store.'
                    }
                    action={
                      hasFilters ? (
                        <Button variant="secondary" icon={X} onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              pageRows.map((c) => {
                const busy = busyId === c.id
                return (
                  <tr key={c.id} className={`transition-colors hover:bg-[#f6f7f4] ${!c.isActive ? 'bg-[#f6f7f4]/60' : ''}`}>
                    <td className={tdClassName}>
                      <div className="flex items-center gap-3">
                        <Avatar customer={c} />
                        <div className="min-w-0">
                          <p className={`truncate font-medium ${c.isActive ? 'text-ink' : 'text-muted'}`}>{fullName(c)}</p>
                          {c.faculty && <p className="truncate text-xs text-muted">{c.faculty}</p>}
                        </div>
                      </div>
                    </td>
                    <td className={tdClassName}>
                      <div className="space-y-0.5 text-xs">
                        <p className="flex items-center gap-1.5 text-ink">
                          <Mail className="h-3.5 w-3.5 text-subtle" />
                          <span className="truncate">{c.email || '—'}</span>
                        </p>
                        <p className="flex items-center gap-1.5 text-muted">
                          <Phone className="h-3.5 w-3.5 text-subtle" />
                          {c.phone || '—'}
                        </p>
                      </div>
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap`}>{regionLabel(c.region)}</td>
                    <td className={`${tdClassName} whitespace-nowrap`}>
                      <p className="flex items-center gap-1.5 text-ink">
                        <ShoppingBag className="h-3.5 w-3.5 text-subtle" />
                        {c.totalOrders}
                      </p>
                      {c.lastOrderDate && <p className="text-xs text-muted">Last {formatDate(c.lastOrderDate)}</p>}
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-right font-medium text-ink`}>{formatCurrency(c.totalSpent)}</td>
                    <td className={`${tdClassName} whitespace-nowrap`}>{formatDate(c.registeredAt)}</td>
                    <td className={tdClassName}>
                      <CustomerBadges customer={c} />
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" icon={Eye} aria-label={`View ${fullName(c)}`} title="View details" onClick={() => setViewing(c)} />
                        <Button variant="ghost" size="sm" icon={Pencil} aria-label={`Edit ${fullName(c)}`} title="Edit" disabled={busy} onClick={() => openEdit(c)} />
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={c.isActive ? UserX : UserCheck}
                          aria-label={c.isActive ? `Deactivate ${fullName(c)}` : `Reactivate ${fullName(c)}`}
                          title={c.isActive ? 'Deactivate account' : 'Reactivate account'}
                          loading={busy}
                          onClick={() => toggleActive(c)}
                          className={c.isActive ? 'text-amber-600 hover:text-amber-700' : 'text-pine hover:text-pine'}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          aria-label={`Delete ${fullName(c)}`}
                          title="Delete permanently"
                          disabled={busy}
                          onClick={() => deleteCustomer(c)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        />
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        <Pagination page={safePage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </TableWrapper>

      {/* View details */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title="Customer details"
        size="lg"
        footer={
          viewing && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                icon={viewing.isActive ? UserX : UserCheck}
                loading={busyId === viewing.id}
                onClick={() => toggleActive(viewing)}
              >
                {viewing.isActive ? 'Deactivate' : 'Reactivate'}
              </Button>
              <Button
                variant="primary"
                icon={Pencil}
                onClick={() => {
                  setViewing(null)
                  openEdit(viewing)
                }}
              >
                Edit
              </Button>
            </div>
          )
        }
      >
        {viewing && (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <Avatar customer={viewing} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-ink">{fullName(viewing)}</p>
                <p className="truncate text-sm text-muted">{viewing.email || 'No email on file'}</p>
                <div className="mt-2">
                  <CustomerBadges customer={viewing} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#f6f7f4] p-3">
                <p className="text-xs text-muted">Orders</p>
                <p className="text-xl font-bold text-ink">{viewing.totalOrders}</p>
              </div>
              <div className="rounded-lg bg-[#f6f7f4] p-3">
                <p className="text-xs text-muted">Total spent</p>
                <p className="break-words text-base font-bold text-ink sm:text-xl">{formatCurrency(viewing.totalSpent)}</p>
              </div>
              <div className="rounded-lg bg-[#f6f7f4] p-3">
                <p className="text-xs text-muted">Last order</p>
                <p className="text-sm font-semibold text-ink">{formatDate(viewing.lastOrderDate)}</p>
              </div>
            </div>

            <section>
              <h4 className="mb-3 text-sm font-semibold text-ink">Profile</h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailRow label="Phone">{viewing.phone || '—'}</DetailRow>
                <DetailRow label="Region">{regionLabel(viewing.region)}</DetailRow>
                <DetailRow label="Address">{viewing.address || '—'}</DetailRow>
                <DetailRow label="Joined">{formatDateTime(viewing.registeredAt)}</DetailRow>
                {viewing.isStudent && (
                  <DetailRow label="Faculty">{viewing.faculty || '—'}</DetailRow>
                )}
              </div>
            </section>

            <section>
              <h4 className="mb-3 text-sm font-semibold text-ink">Saved addresses</h4>
              {viewing.addresses && viewing.addresses.length > 0 ? (
                <ul className="space-y-2">
                  {viewing.addresses.map((a) => (
                    <li key={a.id} className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm">
                      <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-subtle" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">
                          {a.firstName} {a.lastName}
                          {a.isDefault && (
                            <Badge tone="slate" className="ml-2">
                              Default
                            </Badge>
                          )}
                        </p>
                        <p className="text-muted">{a.address}</p>
                        <p className="text-muted">
                          {regionLabel(a.region)} · {a.phone}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No saved delivery addresses.</p>
              )}
            </section>

            <section>
              <h4 className="mb-3 text-sm font-semibold text-ink">Recent orders</h4>
              {viewing.recentOrders && viewing.recentOrders.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-line">
                  <table className={tableClassName}>
                    <thead>
                      <tr>
                        <th className={thClassName}>Order</th>
                        <th className={thClassName}>Date</th>
                        <th className={thClassName}>Status</th>
                        <th className={`${thClassName} text-right`}>Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {viewing.recentOrders.map((o) => (
                        <tr key={o.id}>
                          <td className={`${tdClassName} font-medium text-ink`}>#{o.orderNumber}</td>
                          <td className={`${tdClassName} whitespace-nowrap`}>{formatDate(o.createdAt)}</td>
                          <td className={tdClassName}>
                            <Badge tone={ORDER_STATUS_TONE[o.status] ?? 'slate'}>{titleCase(o.status)}</Badge>
                          </td>
                          <td className={`${tdClassName} whitespace-nowrap text-right`}>{formatCurrency(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted">This customer has not placed any orders yet.</p>
              )}
            </section>
          </div>
        )}
      </Modal>

      {/* Edit */}
      <Modal
        open={Boolean(editing)}
        onClose={() => !saving && setEditing(null)}
        title="Edit customer"
        description={editing ? fullName(editing) : undefined}
        size="lg"
        locked={saving}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={saving} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-customer-form" loading={saving}>
              Save changes
            </Button>
          </div>
        }
      >
        <form id="edit-customer-form" onSubmit={submitEdit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="edit-first" required error={formErrors.firstName}>
              <input
                id="edit-first"
                className={inputClassName}
                value={form.firstName}
                disabled={saving}
                onChange={(e) => updateField('firstName', e.target.value)}
              />
            </Field>
            <Field label="Last name" htmlFor="edit-last" required error={formErrors.lastName}>
              <input
                id="edit-last"
                className={inputClassName}
                value={form.lastName}
                disabled={saving}
                onChange={(e) => updateField('lastName', e.target.value)}
              />
            </Field>
          </div>
          <Field label="Email" htmlFor="edit-email" required error={formErrors.email}>
            <input
              id="edit-email"
              type="email"
              className={inputClassName}
              value={form.email}
              disabled={saving}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone" htmlFor="edit-phone">
              <input
                id="edit-phone"
                type="tel"
                className={inputClassName}
                value={form.phone}
                disabled={saving}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Region" htmlFor="edit-region">
              <select
                id="edit-region"
                className={inputClassName}
                value={form.region}
                disabled={saving}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
              >
                <option value="">Select region</option>
                {REGIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Address" htmlFor="edit-address">
            <input
              id="edit-address"
              className={inputClassName}
              value={form.address}
              disabled={saving}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Field>
          <label className={`${labelClassName} flex cursor-pointer items-center gap-2`}>
            <input
              type="checkbox"
              checked={form.isVerified}
              disabled={saving}
              onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
              className="h-4 w-4 rounded border-field text-ink focus:ring-pine"
            />
            Account verified
          </label>
        </form>
      </Modal>
    </PageContainer>
  )
}
