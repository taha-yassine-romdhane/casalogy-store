"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Ticket,
  Copy,
  Check,
  X,
  Power,
  RefreshCw,
  CalendarClock,
  BarChart3,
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
  Modal,
  useToast,
  useConfirm,
  type BadgeTone,
} from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * Types (mirrors prisma model PromoCode; Decimal fields arrive as strings)
 * ------------------------------------------------------------------------- */

type DiscountType = 'PERCENTAGE' | 'FIXED'

interface PromoCode {
  id: string
  code: string
  description?: string | null
  discountType: DiscountType
  discountValue: number | string
  minOrderAmount?: number | string | null
  maxDiscount?: number | string | null
  usageLimit?: number | null
  usageCount: number
  perUserLimit?: number | null
  startDate?: string | null
  endDate?: string | null
  isActive: boolean
  createdAt: string
  updatedAt?: string
  _count?: { orders: number }
}

interface FormState {
  code: string
  description: string
  discountType: DiscountType
  discountValue: string
  minOrderAmount: string
  maxDiscount: string
  usageLimit: string
  perUserLimit: string
  startDate: string
  endDate: string
  isActive: boolean
}

type FormErrors = Partial<Record<keyof FormState, string>>

const EMPTY_FORM: FormState = {
  code: '',
  description: '',
  discountType: 'PERCENTAGE',
  discountValue: '',
  minOrderAmount: '',
  maxDiscount: '',
  usageLimit: '',
  perUserLimit: '',
  startDate: '',
  endDate: '',
  isActive: true,
}

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

const toNumber = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'string' ? parseFloat(v) : v
  return Number.isFinite(n) ? n : null
}
const money = (v: number | string | null | undefined) => `${(toNumber(v) ?? 0).toFixed(2)} TND`
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** Local yyyy-mm-dd for a date input, without the UTC day-shift of toISOString(). */
const toInputDate = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

type LifecycleStatus = 'active' | 'inactive' | 'expired' | 'scheduled' | 'exhausted'

const lifecycle = (c: PromoCode, now = new Date()): LifecycleStatus => {
  if (!c.isActive) return 'inactive'
  if (c.endDate && new Date(c.endDate) < now) return 'expired'
  if (c.startDate && new Date(c.startDate) > now) return 'scheduled'
  if (c.usageLimit && c.usageCount >= c.usageLimit) return 'exhausted'
  return 'active'
}

const LIFECYCLE_META: Record<LifecycleStatus, { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'green' },
  inactive: { label: 'Inactive', tone: 'slate' },
  expired: { label: 'Expired', tone: 'red' },
  scheduled: { label: 'Upcoming', tone: 'amber' },
  exhausted: { label: 'Limit reached', tone: 'orange' },
}

const CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/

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

export default function PromoCodesPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounced(search)
  const [statusFilter, setStatusFilter] = useState<'' | LifecycleStatus>('')
  const [typeFilter, setTypeFilter] = useState<'' | DiscountType>('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PromoCode | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)

  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const fetchPromoCodes = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch('/api/admin/promo-codes', { cache: 'no-store' })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Failed to load promo codes (${res.status})`)
      }
      const data: PromoCode[] = await res.json()
      setPromoCodes(Array.isArray(data) ? data : [])
      setLoadError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load promo codes'
      if (mode === 'initial') setLoadError(message)
      else toast.error('Could not refresh promo codes', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchPromoCodes('initial')
  }, [fetchPromoCodes])

  /* ------------------------------ derived -------------------------------- */

  const stats = useMemo(() => {
    const byStatus = promoCodes.reduce(
      (acc, c) => {
        acc[lifecycle(c)] += 1
        return acc
      },
      { active: 0, inactive: 0, expired: 0, scheduled: 0, exhausted: 0 } as Record<LifecycleStatus, number>,
    )
    const uses = promoCodes.reduce((sum, c) => sum + c.usageCount, 0)
    return { total: promoCodes.length, ...byStatus, uses }
  }, [promoCodes])

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return promoCodes.filter((c) => {
      if (statusFilter && lifecycle(c) !== statusFilter) return false
      if (typeFilter && c.discountType !== typeFilter) return false
      if (q && !c.code.toLowerCase().includes(q) && !(c.description ?? '').toLowerCase().includes(q)) return false
      return true
    })
  }, [promoCodes, debouncedSearch, statusFilter, typeFilter])

  const hasFilters = Boolean(search || statusFilter || typeFilter)
  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
  }

  /* ------------------------------- form ---------------------------------- */

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (c: PromoCode) => {
    setEditing(c)
    setForm({
      code: c.code,
      description: c.description ?? '',
      discountType: c.discountType,
      discountValue: toNumber(c.discountValue)?.toString() ?? '',
      minOrderAmount: toNumber(c.minOrderAmount)?.toString() ?? '',
      maxDiscount: toNumber(c.maxDiscount)?.toString() ?? '',
      usageLimit: c.usageLimit?.toString() ?? '',
      perUserLimit: c.perUserLimit?.toString() ?? '',
      startDate: toInputDate(c.startDate),
      endDate: toInputDate(c.endDate),
      isActive: c.isActive,
    })
    setErrors({})
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
  }

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e))
  }

  const validate = (f: FormState): FormErrors => {
    const e: FormErrors = {}
    const code = f.code.trim().toUpperCase()
    if (!code) e.code = 'Code is required.'
    else if (!CODE_PATTERN.test(code)) e.code = 'Use 3–32 characters: letters, numbers, “-” or “_”.'
    else if (promoCodes.some((c) => c.code.toUpperCase() === code && c.id !== editing?.id)) e.code = 'This code already exists.'

    const value = parseFloat(f.discountValue)
    if (f.discountValue === '' || Number.isNaN(value)) e.discountValue = 'Discount value is required.'
    else if (f.discountType === 'PERCENTAGE' && (value < 1 || value > 100)) e.discountValue = 'Percentage must be between 1 and 100.'
    else if (f.discountType === 'FIXED' && value <= 0) e.discountValue = 'Amount must be greater than 0.'

    const minOrder = f.minOrderAmount === '' ? null : parseFloat(f.minOrderAmount)
    if (minOrder !== null && (Number.isNaN(minOrder) || minOrder < 0)) e.minOrderAmount = 'Must be 0 or more.'
    if (f.discountType === 'FIXED' && minOrder !== null && !Number.isNaN(value) && minOrder > 0 && minOrder < value)
      e.minOrderAmount = 'Minimum order should be at least the discount amount.'

    const maxDisc = f.maxDiscount === '' ? null : parseFloat(f.maxDiscount)
    if (maxDisc !== null && (Number.isNaN(maxDisc) || maxDisc <= 0)) e.maxDiscount = 'Must be greater than 0.'

    const usageLimit = f.usageLimit === '' ? null : Number(f.usageLimit)
    if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) e.usageLimit = 'Must be a whole number of at least 1.'
    else if (usageLimit !== null && editing && usageLimit < editing.usageCount)
      e.usageLimit = `Already used ${editing.usageCount} times; limit cannot be lower.`

    const perUser = f.perUserLimit === '' ? null : Number(f.perUserLimit)
    if (perUser !== null && (!Number.isInteger(perUser) || perUser < 1)) e.perUserLimit = 'Must be a whole number of at least 1.'

    if (f.startDate && f.endDate && f.endDate < f.startDate) e.endDate = 'End date must be on or after the start date.'
    return e
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    // Payload field names match app/api/admin/promo-codes (POST) and [id] (PUT).
    // Optional fields are sent as null so that clearing them on edit actually clears them
    // (undefined is dropped by JSON.stringify and the PUT handler treats it as "unchanged").
    const payload = {
      code: form.code.trim().toUpperCase(),
      description: form.description.trim() || null,
      discountType: form.discountType,
      discountValue: parseFloat(form.discountValue),
      minOrderAmount: form.minOrderAmount === '' ? null : parseFloat(form.minOrderAmount),
      maxDiscount: form.discountType === 'PERCENTAGE' && form.maxDiscount !== '' ? parseFloat(form.maxDiscount) : null,
      usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
      perUserLimit: form.perUserLimit === '' ? null : Number(form.perUserLimit),
      // Start at local midnight, end at local end-of-day so a code is valid through its last day.
      startDate: form.startDate ? new Date(`${form.startDate}T00:00:00`).toISOString() : null,
      endDate: form.endDate ? new Date(`${form.endDate}T23:59:59.999`).toISOString() : null,
      isActive: form.isActive,
    }

    setSaving(true)
    try {
      const res = await fetch(editing ? `/api/admin/promo-codes/${editing.id}` : '/api/admin/promo-codes', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const message: string = data.error || `Failed to save promo code (${res.status})`
        if (/already exists/i.test(message)) setErrors({ code: 'This code already exists.' })
        throw new Error(message)
      }
      toast.success(editing ? 'Promo code updated' : 'Promo code created', `${payload.code} has been saved.`)
      setModalOpen(false)
      setEditing(null)
      await fetchPromoCodes()
    } catch (err) {
      toast.error('Could not save promo code', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  /* ----------------------------- row actions ----------------------------- */

  const toggleActive = async (c: PromoCode) => {
    setBusyId(c.id)
    try {
      const res = await fetch(`/api/admin/promo-codes/${c.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !c.isActive }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `Failed to update promo code (${res.status})`)
      setPromoCodes((prev) => prev.map((p) => (p.id === c.id ? { ...p, ...(data as PromoCode) } : p)))
      toast.success(c.isActive ? 'Promo code deactivated' : 'Promo code activated', c.code)
    } catch (err) {
      toast.error('Could not update promo code', err instanceof Error ? err.message : undefined)
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (c: PromoCode) => {
    // The DELETE route decides by linked orders only (not usageCount); mirror that so the dialog never
    // promises a deactivation and then hard-deletes.
    const orderCount = c._count?.orders ?? 0
    const used = orderCount > 0
    const result = { deactivated: false }
    const ok = await confirm({
      title: used ? `Deactivate ${c.code}?` : `Delete ${c.code}?`,
      description: used
        ? `This code has been used in ${orderCount} order${orderCount === 1 ? '' : 's'}, so it cannot be deleted. It will be deactivated instead and customers will no longer be able to apply it.`
        : `This permanently deletes the promo code "${c.code}". This cannot be undone.`,
      confirmLabel: used ? 'Deactivate' : 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        setBusyId(c.id)
        try {
          const res = await fetch(`/api/admin/promo-codes/${c.id}`, { method: 'DELETE' })
          const data = await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(data.error || `Failed to delete promo code (${res.status})`)
          result.deactivated = Boolean(data.deactivated)
        } finally {
          setBusyId(null)
        }
      },
    })
    if (!ok) return
    if (result.deactivated) toast.info('Promo code deactivated', `${c.code} has been used in orders, so it was deactivated instead of deleted.`)
    else toast.success('Promo code deleted', `${c.code} was removed.`)
    await fetchPromoCodes()
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      toast.success('Copied to clipboard', code)
      setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 2000)
    } catch {
      toast.error('Could not copy code', 'Clipboard access was denied by the browser.')
    }
  }

  /* ------------------------------ render --------------------------------- */

  const headerActions = (
    <>
      <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchPromoCodes('refresh')} disabled={loading}>
        Refresh
      </Button>
      <Button icon={Plus} onClick={openCreate} disabled={loading}>
        New promo code
      </Button>
    </>
  )

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title="Promo codes" description="Manage discount codes for your store" actions={headerActions} />
        <LoadingState label="Loading promo codes…" />
      </PageContainer>
    )
  }

  if (loadError) {
    return (
      <PageContainer>
        <PageHeader title="Promo codes" description="Manage discount codes for your store" />
        <ErrorState title="Could not load promo codes" message={loadError} onRetry={() => fetchPromoCodes('initial')} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader title="Promo codes" description="Manage discount codes for your store" actions={headerActions} />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total codes" value={stats.total} icon={Ticket} color="slate" onClick={clearFilters} />
        <StatCard
          label="Active now"
          value={stats.active}
          icon={Check}
          color="emerald"
          hint="Usable by customers today"
          onClick={() => {
            clearFilters()
            setStatusFilter('active')
          }}
        />
        <StatCard
          label="Upcoming / expired"
          value={`${stats.scheduled} / ${stats.expired}`}
          icon={CalendarClock}
          color="amber"
          hint={stats.exhausted > 0 ? `${stats.exhausted} reached their usage limit` : 'Based on validity dates'}
        />
        <StatCard label="Total uses" value={stats.uses} icon={BarChart3} color="violet" hint="Across all codes" />
      </div>

      {/* Filters */}
      <Card className="mb-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr]">
          <Field label="Search" htmlFor="promo-search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                id="promo-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by code or description…"
                className={`${inputClassName} pl-9`}
              />
            </div>
          </Field>
          <Field label="Status" htmlFor="promo-status">
            <select id="promo-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as '' | LifecycleStatus)} className={inputClassName}>
              <option value="">All statuses</option>
              {(Object.keys(LIFECYCLE_META) as LifecycleStatus[]).map((s) => (
                <option key={s} value={s}>
                  {LIFECYCLE_META[s].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Type" htmlFor="promo-type">
            <select id="promo-type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as '' | DiscountType)} className={inputClassName}>
              <option value="">All types</option>
              <option value="PERCENTAGE">Percentage</option>
              <option value="FIXED">Fixed amount</option>
            </select>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            Showing <span className="font-medium text-ink">{filtered.length}</span> of{' '}
            <span className="font-medium text-ink">{promoCodes.length}</span> codes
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
              <th className={thClassName}>Code</th>
              <th className={thClassName}>Discount</th>
              <th className={thClassName}>Usage</th>
              <th className={thClassName}>Validity</th>
              <th className={thClassName}>Status</th>
              <th className={`${thClassName} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-0">
                  {promoCodes.length === 0 ? (
                    <EmptyState
                      icon={Ticket}
                      title="No promo codes yet"
                      description="Create your first discount code to start running promotions."
                      action={
                        <Button icon={Plus} onClick={openCreate}>
                          Create your first promo code
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={Search}
                      title="No promo codes match your filters"
                      description="Try a different search term, status or type."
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
              filtered.map((c) => {
                const status = lifecycle(c)
                const meta = LIFECYCLE_META[status]
                const busy = busyId === c.id
                const minOrder = toNumber(c.minOrderAmount)
                const maxDisc = toNumber(c.maxDiscount)
                const usagePct = c.usageLimit ? Math.min(100, Math.round((c.usageCount / c.usageLimit) * 100)) : null
                return (
                  <tr key={c.id} className="transition-colors hover:bg-[#f6f7f4]">
                    <td className={tdClassName}>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-semibold text-ink">{c.code}</span>
                        <button
                          type="button"
                          onClick={() => copyCode(c.code)}
                          aria-label={`Copy code ${c.code}`}
                          className="rounded p-1 text-subtle transition-colors hover:bg-stone hover:text-ink"
                        >
                          {copiedCode === c.code ? <Check className="h-3.5 w-3.5 text-pine" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {c.description && <p className="mt-0.5 max-w-xs truncate text-xs text-muted">{c.description}</p>}
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap`}>
                      <div className="flex items-center gap-2">
                        <Badge tone={c.discountType === 'PERCENTAGE' ? 'violet' : 'blue'}>{c.discountType === 'PERCENTAGE' ? '%' : 'TND'}</Badge>
                        <span className="font-semibold text-ink">
                          {c.discountType === 'PERCENTAGE' ? `${toNumber(c.discountValue) ?? 0}% off` : `${money(c.discountValue)} off`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {minOrder !== null && minOrder > 0 ? `Min. order ${money(minOrder)}` : 'No minimum'}
                        {c.discountType === 'PERCENTAGE' && maxDisc !== null && ` · Max ${money(maxDisc)}`}
                      </p>
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap`}>
                      <span className="font-medium text-ink">{c.usageCount}</span>
                      <span className="text-muted">{c.usageLimit ? ` / ${c.usageLimit}` : ' / ∞'}</span>
                      {usagePct !== null && (
                        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-mist">
                          <div
                            className={`h-full rounded-full ${usagePct >= 100 ? 'bg-orange-500' : usagePct >= 80 ? 'bg-amber-500' : 'bg-pine'}`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      )}
                      {c.perUserLimit && <p className="mt-0.5 text-xs text-muted">{c.perUserLimit} per customer</p>}
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-muted`}>
                      {c.startDate || c.endDate ? (
                        <>
                          <div>{c.startDate ? formatDate(c.startDate) : 'Any time'}</div>
                          <div className="text-xs text-muted">to {c.endDate ? formatDate(c.endDate) : 'no end date'}</div>
                        </>
                      ) : (
                        <span className="text-muted">No date limit</span>
                      )}
                    </td>
                    <td className={tdClassName}>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </td>
                    <td className={`${tdClassName} whitespace-nowrap text-right`}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Power}
                          onClick={() => toggleActive(c)}
                          loading={busy}
                          className={c.isActive ? 'text-pine hover:bg-[#edf7f2]' : undefined}
                          aria-label={c.isActive ? `Deactivate ${c.code}` : `Activate ${c.code}`}
                        >
                          {c.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button variant="ghost" size="sm" icon={Pencil} onClick={() => openEdit(c)} disabled={busy} aria-label={`Edit ${c.code}`}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          onClick={() => handleDelete(c)}
                          disabled={busy}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          aria-label={`Delete ${c.code}`}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </TableWrapper>

      {/* Create / edit modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        size="lg"
        locked={saving}
        title={editing ? `Edit ${editing.code}` : 'New promo code'}
        description={editing ? `Used ${editing.usageCount} time(s) so far.` : 'Customers enter this code at checkout to receive the discount.'}
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="promo-form" loading={saving}>
              {editing ? 'Save changes' : 'Create promo code'}
            </Button>
          </div>
        }
      >
        <form id="promo-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code" htmlFor="promo-code" required error={errors.code} hint={errors.code ? undefined : 'Uppercase letters, numbers, “-” or “_”.'}>
              <input
                id="promo-code"
                type="text"
                value={form.code}
                onChange={(e) => setField('code', e.target.value.toUpperCase().replace(/\s+/g, ''))}
                placeholder="SUMMER20"
                maxLength={32}
                autoComplete="off"
                className={`${inputClassName} font-mono uppercase`}
                disabled={saving}
              />
            </Field>
            <Field label="Description" htmlFor="promo-description">
              <input
                id="promo-description"
                type="text"
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="Summer sale discount"
                className={inputClassName}
                disabled={saving}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Discount type" htmlFor="promo-type-input" required>
              <select
                id="promo-type-input"
                value={form.discountType}
                onChange={(e) => setField('discountType', e.target.value as DiscountType)}
                className={inputClassName}
                disabled={saving}
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed amount (TND)</option>
              </select>
            </Field>
            <Field label={form.discountType === 'PERCENTAGE' ? 'Discount (%)' : 'Discount (TND)'} htmlFor="promo-value" required error={errors.discountValue}>
              <input
                id="promo-value"
                type="number"
                inputMode="decimal"
                value={form.discountValue}
                onChange={(e) => setField('discountValue', e.target.value)}
                placeholder={form.discountType === 'PERCENTAGE' ? '10' : '20.00'}
                min={form.discountType === 'PERCENTAGE' ? 1 : 0.01}
                max={form.discountType === 'PERCENTAGE' ? 100 : undefined}
                step={form.discountType === 'PERCENTAGE' ? 1 : 0.01}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Minimum order amount (TND)" htmlFor="promo-min" error={errors.minOrderAmount} hint={errors.minOrderAmount ? undefined : 'Leave empty for no minimum.'}>
              <input
                id="promo-min"
                type="number"
                inputMode="decimal"
                value={form.minOrderAmount}
                onChange={(e) => setField('minOrderAmount', e.target.value)}
                placeholder="0.00"
                min={0}
                step={0.01}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
            <Field
              label="Maximum discount (TND)"
              htmlFor="promo-max"
              error={errors.maxDiscount}
              hint={errors.maxDiscount ? undefined : form.discountType === 'PERCENTAGE' ? 'Caps the discount for percentage codes.' : 'Only applies to percentage codes.'}
            >
              <input
                id="promo-max"
                type="number"
                inputMode="decimal"
                value={form.maxDiscount}
                onChange={(e) => setField('maxDiscount', e.target.value)}
                placeholder="No cap"
                min={0.01}
                step={0.01}
                className={inputClassName}
                disabled={saving || form.discountType !== 'PERCENTAGE'}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Total usage limit" htmlFor="promo-usage" error={errors.usageLimit} hint={errors.usageLimit ? undefined : 'Leave empty for unlimited.'}>
              <input
                id="promo-usage"
                type="number"
                inputMode="numeric"
                value={form.usageLimit}
                onChange={(e) => setField('usageLimit', e.target.value)}
                placeholder="Unlimited"
                min={1}
                step={1}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
            <Field label="Uses per customer" htmlFor="promo-per-user" error={errors.perUserLimit} hint={errors.perUserLimit ? undefined : 'Leave empty for unlimited.'}>
              <input
                id="promo-per-user"
                type="number"
                inputMode="numeric"
                value={form.perUserLimit}
                onChange={(e) => setField('perUserLimit', e.target.value)}
                placeholder="Unlimited"
                min={1}
                step={1}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="promo-start" error={errors.startDate} hint={errors.startDate ? undefined : 'Valid from 00:00 on this day.'}>
              <input
                id="promo-start"
                type="date"
                value={form.startDate}
                max={form.endDate || undefined}
                onChange={(e) => setField('startDate', e.target.value)}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
            <Field label="End date" htmlFor="promo-end" error={errors.endDate} hint={errors.endDate ? undefined : 'Valid until 23:59 on this day.'}>
              <input
                id="promo-end"
                type="date"
                value={form.endDate}
                min={form.startDate || undefined}
                onChange={(e) => setField('endDate', e.target.value)}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
          </div>

          <label htmlFor="promo-active" className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 hover:bg-[#f6f7f4]">
            <input
              id="promo-active"
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setField('isActive', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-field text-ink focus:ring-pine"
              disabled={saving}
            />
            <span>
              <span className="block text-sm font-medium text-ink">Active</span>
              <span className="block text-xs text-muted">Inactive codes are rejected at checkout regardless of dates.</span>
            </span>
          </label>
        </form>
      </Modal>
    </PageContainer>
  )
}
