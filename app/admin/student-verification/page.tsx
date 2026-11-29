"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, X, Eye, GraduationCap, Mail, ClipboardCheck, Clock, RefreshCw, ImageOff, Search } from 'lucide-react'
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
  inputClassName,
  TableWrapper,
  tableClassName,
  thClassName,
  tdClassName,
  Modal,
  useToast,
  useConfirm,
} from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * Types (mirrors app/api/admin/student-verification/route.ts)
 * ------------------------------------------------------------------------- */

interface PendingStudent {
  id: string
  firstName: string
  lastName: string
  email: string | null
  faculty: string | null
  studentIdFront: string | null
  studentIdBack: string | null
  createdAt: string
}

interface VerifiedStudent {
  id: string
  firstName: string
  lastName: string
  email: string | null
  faculty: string | null
  studentVerifiedAt: string | null
}

type Tab = 'pending' | 'verified'

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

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

const fullName = (s: { firstName: string; lastName: string }) => `${s.firstName} ${s.lastName}`.trim()

const matchesSearch = (s: { firstName: string; lastName: string; email: string | null; faculty: string | null }, search: string) =>
  !search || `${s.firstName} ${s.lastName} ${s.email ?? ''} ${s.faculty ?? ''}`.toLowerCase().includes(search)
const initials = (s: { firstName: string; lastName: string }) =>
  `${s.firstName?.[0] ?? ''}${s.lastName?.[0] ?? ''}`.toUpperCase() || '?'

function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

function Avatar({ student }: { student: { firstName: string; lastName: string } }) {
  return (
    <div aria-hidden className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
      {initials(student)}
    </div>
  )
}

function IdThumbnail({ src, label, onClick }: { src: string | null; label: string; onClick?: () => void }) {
  if (!src) {
    return (
      <div className="flex h-20 w-28 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-field bg-[#f6f7f4] text-subtle">
        <ImageOff className="h-4 w-4" />
        <span className="text-[11px]">{label} missing</span>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View student ID ${label.toLowerCase()}`}
      className="group relative h-20 w-28 overflow-hidden rounded-lg border border-line bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-pine"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`Student ID ${label.toLowerCase()}`} className="h-full w-full object-cover" />
      <span className="absolute inset-0 flex items-center justify-center bg-ink/0 text-white opacity-0 transition group-hover:bg-ink/50 group-hover:opacity-100">
        <Eye className="h-5 w-5" />
      </span>
      <span className="absolute bottom-1 left-1 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-white">{label}</span>
    </button>
  )
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function StudentVerificationPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [pending, setPending] = useState<PendingStudent[]>([])
  const [verified, setVerified] = useState<VerifiedStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('pending')
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim().toLowerCase(), 300)

  const [processingId, setProcessingId] = useState<string | null>(null)
  const [preview, setPreview] = useState<PendingStudent | null>(null)

  const fetchData = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch('/api/admin/student-verification', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.error || `Request failed (${res.status})`)
      setPending(Array.isArray(data.pending) ? data.pending : [])
      setVerified(Array.isArray(data.verified) ? data.verified : [])
      setLoadError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load student verifications'
      if (mode === 'initial') setLoadError(message)
      else toast.error('Could not refresh', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    fetchData('initial')
  }, [fetchData])

  /* ----- derived ----- */

  const filteredPending = useMemo(() => pending.filter((s) => matchesSearch(s, search)), [pending, search])
  const filteredVerified = useMemo(() => verified.filter((s) => matchesSearch(s, search)), [verified, search])

  const verifiedThisMonth = useMemo(() => {
    const now = new Date()
    return verified.filter((s) => {
      if (!s.studentVerifiedAt) return false
      const d = new Date(s.studentVerifiedAt)
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    }).length
  }, [verified])

  /* ----- actions ----- */

  const postAction = async (studentId: string, action: 'approve' | 'reject') => {
    setProcessingId(studentId)
    try {
      const res = await fetch('/api/admin/student-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, action }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.error || `Request failed (${res.status})`)
    } finally {
      setProcessingId(null)
    }
  }

  const approve = async (s: PendingStudent) => {
    const ok = await confirm({
      title: `Approve ${fullName(s)} as a student?`,
      description: 'The account will be marked as a verified student and shown as such on the customer\'s profile. No discount is applied automatically at checkout.',
      confirmLabel: 'Approve',
      tone: 'default',
      onConfirm: () => postAction(s.id, 'approve'),
    }).catch((err: unknown) => {
      toast.error('Could not approve verification', err instanceof Error ? err.message : undefined)
      return false
    })
    if (!ok) return
    toast.success('Student verified', fullName(s))
    if (preview?.id === s.id) setPreview(null)
    await fetchData()
  }

  const reject = async (s: PendingStudent) => {
    const ok = await confirm({
      title: `Reject ${fullName(s)}'s application?`,
      description:
        'The uploaded ID documents and faculty will be removed and the account will revert to a regular (non-student) customer. This cannot be undone from the admin.',
      confirmLabel: 'Reject application',
      tone: 'danger',
      onConfirm: () => postAction(s.id, 'reject'),
    }).catch((err: unknown) => {
      toast.error('Could not reject verification', err instanceof Error ? err.message : undefined)
      return false
    })
    if (!ok) return
    toast.success('Application rejected', fullName(s))
    if (preview?.id === s.id) setPreview(null)
    await fetchData()
  }

  /* ----- render ----- */

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title="Student verification" description="Review and approve student discount applications" />
        <LoadingState label="Loading applications…" />
      </PageContainer>
    )
  }

  if (loadError) {
    return (
      <PageContainer>
        <PageHeader title="Student verification" description="Review and approve student discount applications" />
        <ErrorState title="Could not load applications" message={loadError} onRetry={() => fetchData('initial')} />
      </PageContainer>
    )
  }

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'pending', label: 'Pending', count: pending.length },
    { key: 'verified', label: 'Verified', count: verified.length },
  ]
  // The API only returns the 10 most recently verified students, so 10 means "10 or more".
  const verifiedCapped = verified.length >= 10
  const verifiedLabel = verifiedCapped ? `${verified.length}+` : verified.length
  const verifiedThisMonthLabel = verifiedCapped && verifiedThisMonth === verified.length ? `${verifiedThisMonth}+` : verifiedThisMonth

  return (
    <PageContainer>
      <PageHeader
        title="Student verification"
        description="Review and approve student discount applications"
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchData()}>
            Refresh
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Pending review"
          value={pending.length}
          icon={Clock}
          color="amber"
          hint={pending.length ? 'Waiting for your decision' : 'Queue is clear'}
          onClick={() => setTab('pending')}
        />
        <StatCard
          label="Verified students"
          value={verifiedLabel}
          icon={ClipboardCheck}
          color="emerald"
          hint={verifiedCapped ? 'Only the 10 most recent are listed' : 'All verified students'}
          onClick={() => setTab('verified')}
        />
        <StatCard label="Verified this month" value={verifiedThisMonthLabel} icon={GraduationCap} color="violet" hint="Among the listed approvals" />
      </div>

      {/* Toolbar: tabs + search */}
      <Card className="mb-4" padded={false}>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label="Verification status" className="inline-flex rounded-lg bg-mist p-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  tab === t.key ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
                }`}
              >
                {t.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs ${
                    tab === t.key && t.key === 'pending' && t.count > 0 ? 'bg-amber-100 text-amber-800' : 'bg-stone text-ink'
                  }`}
                >
                  {t.key === 'verified' ? verifiedLabel : t.count}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 sm:w-80">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                id="sv-search"
                type="search"
                aria-label="Search students"
                placeholder="Name, email or faculty…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className={`${inputClassName} pl-9`}
              />
            </div>
            {searchInput && (
              <Button variant="ghost" size="sm" icon={X} aria-label="Clear search" onClick={() => setSearchInput('')} />
            )}
          </div>
        </div>
      </Card>

      {/* Pending queue */}
      {tab === 'pending' && (
        <TableWrapper>
          <table className={tableClassName}>
            <thead>
              <tr>
                <th className={thClassName}>Student</th>
                <th className={thClassName}>Faculty</th>
                <th className={thClassName}>ID documents</th>
                <th className={thClassName}>Registered</th>
                <th className={`${thClassName} text-right`}>Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-white">
              {filteredPending.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-0">
                    <EmptyState
                      icon={search ? Search : ClipboardCheck}
                      title={search ? 'No pending applications match your search' : 'No pending verifications'}
                      description={
                        search
                          ? 'Try a different name, email or faculty.'
                          : 'All student applications have been reviewed. New applications appear here as soon as a customer uploads their student ID.'
                      }
                      action={
                        search ? (
                          <Button variant="secondary" icon={X} onClick={() => setSearchInput('')}>
                            Clear search
                          </Button>
                        ) : verified.length > 0 ? (
                          <Button variant="secondary" onClick={() => setTab('verified')}>
                            View verified students
                          </Button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredPending.map((s) => {
                  const busy = processingId === s.id
                  const anyBusy = processingId !== null
                  return (
                    <tr key={s.id} className="transition-colors hover:bg-[#f6f7f4]">
                      <td className={tdClassName}>
                        <div className="flex items-center gap-3">
                          <Avatar student={s} />
                          <div className="min-w-0">
                            <p className="font-medium text-ink">{fullName(s)}</p>
                            <p className="flex items-center gap-1 truncate text-xs text-muted">
                              <Mail className="h-3 w-3" />
                              {s.email || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={tdClassName}>{s.faculty || <span className="text-subtle">Not provided</span>}</td>
                      <td className={tdClassName}>
                        <div className="flex items-center gap-2">
                          <IdThumbnail src={s.studentIdFront} label="Front" onClick={() => setPreview(s)} />
                          <IdThumbnail src={s.studentIdBack} label="Back" onClick={() => setPreview(s)} />
                        </div>
                      </td>
                      <td className={`${tdClassName} whitespace-nowrap`}>
                        <p>{formatDate(s.createdAt)}</p>
                        <Badge tone="amber" className="mt-1">
                          Pending
                        </Badge>
                      </td>
                      <td className={`${tdClassName} whitespace-nowrap text-right`}>
                        <div className="inline-flex items-center gap-1.5">
                          <Button variant="ghost" size="sm" icon={Eye} aria-label={`Review documents for ${fullName(s)}`} title="Review documents" onClick={() => setPreview(s)} />
                          <Button variant="secondary" size="sm" icon={X} disabled={anyBusy && !busy} loading={busy} onClick={() => reject(s)} className="text-red-600 hover:bg-red-50">
                            Reject
                          </Button>
                          <Button variant="primary" size="sm" icon={Check} disabled={anyBusy && !busy} loading={busy} onClick={() => approve(s)}>
                            Approve
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </TableWrapper>
      )}

      {/* Verified list */}
      {tab === 'verified' && (
        <TableWrapper>
          <table className={tableClassName}>
            <thead>
              <tr>
                <th className={thClassName}>Student</th>
                <th className={thClassName}>Faculty</th>
                <th className={thClassName}>Verified on</th>
                <th className={`${thClassName} text-right`}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-white">
              {filteredVerified.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-0">
                    <EmptyState
                      icon={GraduationCap}
                      title={search ? 'No verified students match your search' : 'No verified students yet'}
                      description={search ? 'Try a different name, email or faculty.' : 'Approved applications will be listed here.'}
                      action={
                        search ? (
                          <Button variant="secondary" icon={X} onClick={() => setSearchInput('')}>
                            Clear search
                          </Button>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredVerified.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-[#f6f7f4]">
                    <td className={tdClassName}>
                      <div className="flex items-center gap-3">
                        <Avatar student={s} />
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{fullName(s)}</p>
                          <p className="flex items-center gap-1 truncate text-xs text-muted">
                            <Mail className="h-3 w-3" />
                            {s.email || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={tdClassName}>{s.faculty || <span className="text-subtle">Not provided</span>}</td>
                    <td className={`${tdClassName} whitespace-nowrap`}>{formatDateTime(s.studentVerifiedAt)}</td>
                    <td className={`${tdClassName} text-right`}>
                      <Badge tone="green">
                        <Check className="h-3 w-3" />
                        Verified
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {verified.length >= 10 && (
            <p className="border-t border-line px-4 py-3 text-xs text-muted">
              Showing the 10 most recently verified students. Use the Customers page to browse all student accounts.
            </p>
          )}
        </TableWrapper>
      )}

      {/* Document preview / decision modal */}
      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title="Student ID documents"
        description={preview ? `${fullName(preview)} · ${preview.email || 'no email'}${preview.faculty ? ` · ${preview.faculty}` : ''}` : undefined}
        size="xl"
        locked={processingId !== null}
        footer={
          preview && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">Account created {formatDateTime(preview.createdAt)}</p>
              <div className="flex gap-2">
                <Button variant="secondary" icon={X} loading={processingId === preview.id} onClick={() => reject(preview)} className="text-red-600 hover:bg-red-50">
                  Reject
                </Button>
                <Button variant="primary" icon={Check} loading={processingId === preview.id} onClick={() => approve(preview)}>
                  Approve
                </Button>
              </div>
            </div>
          )
        }
      >
        {preview && (
          <div className="grid gap-4 md:grid-cols-2">
            {(['front', 'back'] as const).map((side) => {
              const src = side === 'front' ? preview.studentIdFront : preview.studentIdBack
              const label = side === 'front' ? 'Front side' : 'Back side'
              return (
                <div key={side} className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
                  {src ? (
                    <a href={src} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-line bg-[#f6f7f4]" title="Open full size in a new tab">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Student ID ${label.toLowerCase()}`} className="h-auto w-full object-contain" />
                    </a>
                  ) : (
                    <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-field bg-[#f6f7f4] text-subtle">
                      <ImageOff className="h-6 w-6" />
                      <p className="text-sm">Not uploaded</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Modal>
    </PageContainer>
  )
}
