"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  BadgeCheck,
  ExternalLink,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageContainer,
  PageHeader,
  Pagination,
  StatCard,
  TableWrapper,
  inputClassName,
  tableClassName,
  tdClassName,
  thClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (mirror app/api/admin/reviews/route.ts)
 * ------------------------------------------------------------------------- */

interface Review {
  id: string
  rating: number
  title: string | null
  comment: string | null
  isVerified: boolean
  createdAt: string
  updatedAt: string
  user: { id: string; firstName: string; lastName: string; email: string | null }
  product: {
    id: string
    name: string
    slug: string
    images: { url: string; altText: string | null }[]
  }
}

interface ReviewsResponse {
  reviews: Review[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  stats: { total: number; averageRating: number; verified: number }
}

const PAGE_SIZE = 20
const COMMENT_PREVIEW_LENGTH = 140

function formatDate(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`${rating} out of 5 stars`} title={`${rating}/5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn('h-4 w-4', n <= rating ? 'fill-amber-400 text-amber-400' : 'fill-muted text-subtle')}
          aria-hidden="true"
        />
      ))}
    </span>
  )
}

function ReviewComment({ title, comment }: { title: string | null; comment: string | null }) {
  const [expanded, setExpanded] = useState(false)
  const text = comment?.trim() ?? ''
  const isLong = text.length > COMMENT_PREVIEW_LENGTH
  const shown = expanded || !isLong ? text : `${text.slice(0, COMMENT_PREVIEW_LENGTH).trimEnd()}…`

  if (!title && !text) {
    return <span className="text-sm italic text-subtle">No comment</span>
  }

  return (
    <div className="max-w-md">
      {title && <p className="text-sm font-medium text-ink">{title}</p>}
      {text && <p className="whitespace-pre-line text-sm text-muted">{shown}</p>}
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs font-medium text-ink underline-offset-2 hover:underline"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function ReviewsPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [data, setData] = useState<ReviewsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [rating, setRating] = useState('')
  const [verified, setVerified] = useState('')

  const [busyId, setBusyId] = useState<string | null>(null)
  const requestRef = useRef(0)

  // Debounce free-text search
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const fetchReviews = useCallback(
    async (opts?: { silent?: boolean }) => {
      const request = ++requestRef.current
      if (opts?.silent) setRefreshing(true)
      else setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
        if (search) params.set('search', search)
        if (rating) params.set('rating', rating)
        if (verified) params.set('verified', verified)

        const res = await fetch(`/api/admin/reviews?${params.toString()}`, { cache: 'no-store' })
        if (!res.ok) {
          const body = await res.json().catch(() => null)
          throw new Error(body?.error || `Request failed (${res.status})`)
        }
        const json: ReviewsResponse = await res.json()
        // A newer request (filter or page changed meanwhile) owns the list now
        if (request !== requestRef.current) return
        // The last row of the last page was deleted: step back instead of showing an empty page
        if (json.reviews.length === 0 && json.pagination.total > 0 && page > json.pagination.totalPages) {
          setPage(json.pagination.totalPages)
          return
        }
        setData(json)
      } catch (err) {
        if (request !== requestRef.current) return
        const message = err instanceof Error ? err.message : 'Failed to load reviews'
        if (opts?.silent) toast.error('Could not refresh reviews', message)
        else setError(message)
      } finally {
        if (request === requestRef.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [page, search, rating, verified, toast],
  )

  useEffect(() => {
    fetchReviews({ silent: data !== null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, rating, verified])

  const hasFilters = Boolean(search || rating || verified)

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setRating('')
    setVerified('')
    setPage(1)
  }

  const toggleVerified = async (review: Review) => {
    setBusyId(review.id)
    try {
      const res = await fetch(`/api/admin/reviews/${review.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isVerified: !review.isVerified }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.error || `Request failed (${res.status})`)
      }
      toast.success(review.isVerified ? 'Marked as unverified' : 'Marked as verified purchase')
      await fetchReviews({ silent: true })
    } catch (err) {
      toast.error('Could not update review', err instanceof Error ? err.message : undefined)
    } finally {
      setBusyId(null)
    }
  }

  const deleteReview = async (review: Review) => {
    const customer = `${review.user.firstName} ${review.user.lastName}`.trim()
    await confirm({
      title: 'Delete this review?',
      description: `The ${review.rating}-star review by ${customer} on "${review.product.name}" will be permanently deleted. This cannot be undone.`,
      confirmLabel: 'Delete review',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/reviews/${review.id}`, { method: 'DELETE' })
        if (!res.ok) {
          const body = await res.json().catch(() => null)
          throw new Error(body?.error || `Request failed (${res.status})`)
        }
        toast.success('Review deleted')
        await fetchReviews({ silent: true })
      },
    })
  }

  const stats = data?.stats
  const reviews = data?.reviews ?? []
  const pagination = data?.pagination

  const averageLabel = useMemo(() => {
    if (!stats || stats.total === 0) return '—'
    return stats.averageRating.toFixed(1)
  }, [stats])

  if (loading && !data) {
    return (
      <PageContainer>
        <PageHeader title="Reviews" description="Moderate customer reviews and ratings" />
        <LoadingState label="Loading reviews…" />
      </PageContainer>
    )
  }

  if (error && !data) {
    return (
      <PageContainer>
        <PageHeader title="Reviews" description="Moderate customer reviews and ratings" />
        <ErrorState title="Could not load reviews" message={error} onRetry={() => fetchReviews()} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Reviews"
        description="Moderate customer reviews and ratings"
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchReviews({ silent: true })}>
            Refresh
          </Button>
        }
      />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total reviews" value={stats?.total ?? 0} icon={MessageSquare} color="slate" />
        <StatCard
          label="Average rating"
          value={
            <span className="inline-flex items-center gap-2">
              {averageLabel}
              {stats && stats.total > 0 && <Stars rating={Math.round(stats.averageRating)} />}
            </span>
          }
          icon={Star}
          color="amber"
          hint={stats && stats.total > 0 ? 'out of 5 across all reviews' : 'No ratings yet'}
        />
        <StatCard
          label="Verified purchases"
          value={stats?.verified ?? 0}
          icon={BadgeCheck}
          color="emerald"
          hint={stats && stats.total > 0 ? `${Math.round((stats.verified / stats.total) * 100)}% of reviews` : undefined}
          onClick={() => {
            setVerified('true')
            setPage(1)
          }}
        />
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-line bg-white p-4 shadow-sm lg:flex-row lg:items-end">
        <Field label="Search" htmlFor="review-search" className="flex-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              id="review-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Product, customer name, email or comment…"
              className={cn(inputClassName, 'pl-9')}
            />
          </div>
        </Field>
        <Field label="Rating" htmlFor="review-rating" className="w-full lg:w-44">
          <select
            id="review-rating"
            value={rating}
            onChange={(e) => {
              setRating(e.target.value)
              setPage(1)
            }}
            className={inputClassName}
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} star{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Purchase status" htmlFor="review-verified" className="w-full lg:w-48">
          <select
            id="review-verified"
            value={verified}
            onChange={(e) => {
              setVerified(e.target.value)
              setPage(1)
            }}
            className={inputClassName}
          >
            <option value="">All reviews</option>
            <option value="true">Verified purchase</option>
            <option value="false">Unverified</option>
          </select>
        </Field>
        {hasFilters && (
          <Button variant="ghost" icon={X} onClick={clearFilters} className="lg:mb-0">
            Clear filters
          </Button>
        )}
      </div>

      <p className="mb-3 text-sm text-muted" aria-live="polite">
        {pagination ? (
          <>
            <span className="font-medium text-ink">{pagination.total}</span> review{pagination.total === 1 ? '' : 's'}
            {hasFilters ? ' match your filters' : ''}
          </>
        ) : null}
      </p>

      {/* Table */}
      <TableWrapper>
        <table className={tableClassName}>
          <thead>
            <tr>
              <th className={thClassName}>Product</th>
              <th className={thClassName}>Customer</th>
              <th className={thClassName}>Rating</th>
              <th className={thClassName}>Review</th>
              <th className={thClassName}>Date</th>
              <th className={thClassName}>Status</th>
              <th className={cn(thClassName, 'text-right')}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {reviews.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-0">
                  <EmptyState
                    icon={MessageSquare}
                    title={hasFilters ? 'No reviews match your filters' : 'No reviews yet'}
                    description={
                      hasFilters
                        ? 'Try a different search term or clear the filters.'
                        : 'Customer reviews will appear here once shoppers start rating your products.'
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
              reviews.map((review) => {
                const image = review.product.images[0]
                const customer = `${review.user.firstName} ${review.user.lastName}`.trim() || 'Customer'
                const busy = busyId === review.id
                return (
                  <tr key={review.id} className="transition-colors hover:bg-[#f6f7f4]">
                    <td className={tdClassName}>
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-[#f6f7f4]">
                          {image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image.url} alt={image.altText ?? review.product.name} className="h-full w-full object-cover" />
                          ) : (
                            <Package className="h-5 w-5 text-subtle" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/products/${review.product.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-[16rem] items-center gap-1 truncate text-sm font-medium text-ink hover:underline"
                            title={review.product.name}
                          >
                            <span className="truncate">{review.product.name}</span>
                            <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 text-subtle" />
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td className={tdClassName}>
                      <p className="whitespace-nowrap text-sm font-medium text-ink">{customer}</p>
                      {review.user.email && <p className="text-xs text-muted">{review.user.email}</p>}
                    </td>
                    <td className={cn(tdClassName, 'whitespace-nowrap')}>
                      <Stars rating={review.rating} />
                    </td>
                    <td className={tdClassName}>
                      <ReviewComment title={review.title} comment={review.comment} />
                    </td>
                    <td className={cn(tdClassName, 'whitespace-nowrap text-xs text-muted')}>{formatDate(review.createdAt)}</td>
                    <td className={tdClassName}>
                      {review.isVerified ? (
                        <Badge tone="green">
                          <BadgeCheck className="h-3 w-3" />
                          Verified purchase
                        </Badge>
                      ) : (
                        <Badge tone="slate">Unverified</Badge>
                      )}
                    </td>
                    <td className={cn(tdClassName, 'text-right')}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={review.isVerified ? ShieldOff : ShieldCheck}
                          loading={busy}
                          disabled={busyId !== null && !busy}
                          onClick={() => toggleVerified(review)}
                          aria-label={review.isVerified ? 'Mark as unverified' : 'Mark as verified purchase'}
                          title={review.isVerified ? 'Mark as unverified' : 'Mark as verified purchase'}
                        >
                          <span className="hidden xl:inline">{review.isVerified ? 'Unverify' : 'Verify'}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          disabled={busyId !== null}
                          onClick={() => deleteReview(review)}
                          aria-label="Delete review"
                          title="Delete review"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <span className="hidden xl:inline">Delete</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        {pagination && pagination.total > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            pageSize={pagination.limit}
            onPageChange={(p) => setPage(p)}
          />
        )}
      </TableWrapper>
    </PageContainer>
  )
}
