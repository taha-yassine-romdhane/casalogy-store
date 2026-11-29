"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Copy, Download, Mail, Search, Trash2, Users } from 'lucide-react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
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

interface Subscriber {
  id: string
  email: string
  source: string | null
  createdAt: string
}

const PAGE_SIZE = 25

const SOURCE_LABEL: Record<string, string> = {
  home: 'Home page',
  footer: 'Footer',
  shop: 'Product list',
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export default function NewsletterPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [subscribers, setSubscribers] = useState<Subscriber[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/newsletter', { cache: 'no-store' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to load subscribers')
      setSubscribers(Array.isArray(data.subscribers) ? data.subscribers : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscribers')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? subscribers.filter((s) => s.email.toLowerCase().includes(q)) : subscribers
  }, [subscribers, search])

  useEffect(() => {
    setPage(1)
  }, [search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const last30Days = useMemo(() => {
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000
    return subscribers.filter((s) => new Date(s.createdAt).getTime() >= since).length
  }, [subscribers])

  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText(filtered.map((s) => s.email).join(', '))
      toast.success('Emails copied', `${filtered.length} address${filtered.length === 1 ? '' : 'es'} ready to paste into your email tool.`)
    } catch {
      toast.error('Could not copy', 'Your browser blocked clipboard access. Use the CSV download instead.')
    }
  }

  const downloadCsv = () => {
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
    const rows = [
      ['Email', 'Signed up from', 'Date'],
      ...filtered.map((s) => [s.email, SOURCE_LABEL[s.source ?? ''] ?? s.source ?? '', new Date(s.createdAt).toISOString().slice(0, 10)]),
    ]
    const csv = rows.map((row) => row.map(escape).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `casalogy-newsletter-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const remove = async (subscriber: Subscriber) => {
    const ok = await confirm({
      title: 'Remove this subscriber?',
      description: `${subscriber.email} will be taken off the newsletter list. They can sign up again from the store.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const response = await fetch(`/api/admin/newsletter/${subscriber.id}`, { method: 'DELETE' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to remove subscriber')
      setSubscribers((current) => current.filter((s) => s.id !== subscriber.id))
      toast.success('Subscriber removed', subscriber.email)
    } catch (err) {
      toast.error('Could not remove subscriber', err instanceof Error ? err.message : undefined)
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading subscribers…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState title="Could not load subscribers" message={error} onRetry={load} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Newsletter"
        description="People who joined the email list from the store. Export them to send a campaign with your email tool."
        actions={
          <>
            <Button variant="secondary" icon={Copy} onClick={copyEmails} disabled={filtered.length === 0}>
              Copy emails
            </Button>
            <Button icon={Download} onClick={downloadCsv} disabled={filtered.length === 0}>
              Download CSV
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Subscribers" value={subscribers.length} icon={Users} color="emerald" hint="All time" />
        <StatCard label="New in the last 30 days" value={last30Days} icon={Mail} color="slate" />
      </div>

      <div className="rounded-xl border border-line bg-white shadow-sm">
        <div className="border-b border-line p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <label htmlFor="subscriber-search" className="sr-only">
              Search by email
            </label>
            <input
              id="subscriber-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by email"
              className={cn(inputClassName, 'pl-9')}
            />
          </div>
        </div>

        {subscribers.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No subscribers yet"
            description="Sign-ups from the home page, the product lists and the footer will appear here."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No email matches your search"
            action={
              <Button variant="secondary" onClick={() => setSearch('')}>
                Clear search
              </Button>
            }
          />
        ) : (
          <>
            <TableWrapper>
              <table className={tableClassName}>
                <thead>
                  <tr>
                    <th className={thClassName}>Email</th>
                    <th className={thClassName}>Signed up from</th>
                    <th className={thClassName}>Date</th>
                    <th className={cn(thClassName, 'text-right')}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((subscriber) => (
                    <tr key={subscriber.id} className="hover:bg-[#f6f7f4]">
                      <td className={cn(tdClassName, 'font-medium text-ink')}>
                        <a href={`mailto:${subscriber.email}`} className="hover:underline">
                          {subscriber.email}
                        </a>
                      </td>
                      <td className={tdClassName}>
                        <Badge tone="slate">{SOURCE_LABEL[subscriber.source ?? ''] ?? subscriber.source ?? 'Unknown'}</Badge>
                      </td>
                      <td className={cn(tdClassName, 'whitespace-nowrap')}>{formatDate(subscriber.createdAt)}</td>
                      <td className={cn(tdClassName, 'text-right')}>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          onClick={() => remove(subscriber)}
                          aria-label={`Remove ${subscriber.email}`}
                        >
                          Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrapper>
            {totalPages > 1 && (
              <div className="border-t border-line p-4">
                <Pagination page={page} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
              </div>
            )}
          </>
        )}
      </div>
    </PageContainer>
  )
}
