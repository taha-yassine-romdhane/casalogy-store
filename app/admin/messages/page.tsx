"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Inbox,
  Mail,
  MailOpen,
  RefreshCw,
  Reply,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  inputClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (mirrors prisma ContactMessage)
 * ------------------------------------------------------------------------- */

type MessageStatus = 'new' | 'in_progress' | 'resolved'
type MessagePriority = 'low' | 'medium' | 'high'

interface ContactMessage {
  id: string
  name: string
  email: string
  subject: string
  message: string
  isRead: boolean
  isStarred: boolean
  priority: MessagePriority
  status: MessageStatus
  respondedAt?: string | null
  createdAt: string
  updatedAt: string
}

type Filter = 'all' | 'unread' | 'read' | 'starred' | 'new' | 'in_progress' | 'resolved'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
  { value: 'starred', label: 'Starred' },
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Archived' },
]

const STATUS_META: Record<MessageStatus, { label: string; tone: 'blue' | 'amber' | 'slate' }> = {
  new: { label: 'New', tone: 'blue' },
  in_progress: { label: 'In progress', tone: 'amber' },
  resolved: { label: 'Archived', tone: 'slate' },
}

const PRIORITY_META: Record<MessagePriority, { label: string; tone: 'red' | 'amber' | 'slate' }> = {
  high: { label: 'High', tone: 'red' },
  medium: { label: 'Medium', tone: 'amber' },
  low: { label: 'Low', tone: 'slate' },
}

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

function formatDateTime(value: string) {
  const d = new Date(value)
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

function relativeDate(value: string) {
  const diff = Date.now() - new Date(value).getTime()
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return 'just now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d ago`
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?'
}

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

export default function MessagesPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounced(search)
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null) // `${id}:${action}`

  const fetchMessages = useCallback(async (silent = false) => {
    try {
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError(null)
      const res = await fetch('/api/admin/messages', { cache: 'no-store' })
      if (!res.ok) throw new Error(`Failed to load messages (${res.status})`)
      const data = (await res.json()) as ContactMessage[]
      setMessages(Array.isArray(data) ? data : [])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load messages'
      if (silent) toast.error('Could not refresh messages', `${message}. The list below may be out of date.`)
      else setError(message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    fetchMessages()
  }, [fetchMessages])

  /* ----- derived ----- */
  const unreadCount = useMemo(() => messages.filter((m) => !m.isRead).length, [messages])

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return messages.filter((m) => {
      if (filter === 'unread' && m.isRead) return false
      if (filter === 'read' && !m.isRead) return false
      if (filter === 'starred' && !m.isStarred) return false
      if ((filter === 'new' || filter === 'in_progress' || filter === 'resolved') && m.status !== filter) return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      )
    })
  }, [messages, filter, debouncedSearch])

  const selected = useMemo(() => messages.find((m) => m.id === selectedId) ?? null, [messages, selectedId])
  const hasActiveFilters = filter !== 'all' || search.trim() !== ''

  /* ----- mutations ----- */
  const patchMessage = useCallback(
    async (id: string, patch: Partial<Pick<ContactMessage, 'isRead' | 'isStarred' | 'status' | 'priority' | 'respondedAt'>>, action: string) => {
      setBusy(`${id}:${action}`)
      try {
        const res = await fetch(`/api/admin/messages?id=${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.error || `Update failed (${res.status})`)
        }
        const updated = (await res.json()) as ContactMessage
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...updated } : m)))
        return true
      } catch (err) {
        toast.error('Could not update message', err instanceof Error ? err.message : undefined)
        return false
      } finally {
        setBusy(null)
      }
    },
    [toast],
  )

  const openMessage = (m: ContactMessage) => {
    setSelectedId(m.id)
    if (!m.isRead) {
      // Optimistic, then confirm with the API
      setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, isRead: true } : x)))
      patchMessage(m.id, { isRead: true }, 'read').then((ok) => {
        if (!ok) setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, isRead: false } : x)))
      })
    }
  }

  const toggleRead = async (m: ContactMessage) => {
    const ok = await patchMessage(m.id, { isRead: !m.isRead }, 'read')
    if (ok) toast.success(m.isRead ? 'Marked as unread' : 'Marked as read')
  }

  const toggleStar = async (m: ContactMessage) => {
    await patchMessage(m.id, { isStarred: !m.isStarred }, 'star')
  }

  const setStatus = async (m: ContactMessage, status: MessageStatus) => {
    const ok = await patchMessage(m.id, { status }, 'status')
    if (ok) toast.success(status === 'resolved' ? 'Message archived' : `Status set to ${STATUS_META[status].label}`)
  }

  const setPriority = async (m: ContactMessage, priority: MessagePriority) => {
    await patchMessage(m.id, { priority }, 'priority')
  }

  const archive = async (m: ContactMessage) => {
    const ok = await confirm({
      title: 'Archive this message?',
      description: `"${m.subject}" from ${m.name} will be moved to Archived. You can restore it later.`,
      confirmLabel: 'Archive',
      onConfirm: async () => {
        const ok = await patchMessage(m.id, { status: 'resolved' }, 'status')
        if (!ok) throw new Error('Archive failed')
      },
    })
    if (ok) toast.success('Message archived')
  }

  const remove = async (m: ContactMessage) => {
    const ok = await confirm({
      title: 'Delete this message?',
      description: `"${m.subject}" from ${m.name} (${m.email}) will be permanently deleted. This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/messages?id=${encodeURIComponent(m.id)}`, { method: 'DELETE' })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.error || `Delete failed (${res.status})`)
        }
      },
    })
    if (ok) {
      setMessages((prev) => prev.filter((x) => x.id !== m.id))
      if (selectedId === m.id) setSelectedId(null)
      toast.success('Message deleted')
    }
  }

  const markResponded = async (m: ContactMessage) => {
    // There is no email-sending API; reply opens the mail client via mailto and we record the response time.
    const patch: Partial<ContactMessage> = { respondedAt: new Date().toISOString() }
    if (m.status === 'new') patch.status = 'in_progress'
    await patchMessage(m.id, patch, 'reply')
  }

  const mailtoHref = (m: ContactMessage) => {
    const subject = encodeURIComponent(`Re: ${m.subject}`)
    const body = encodeURIComponent(`\n\n---\nOn ${formatDateTime(m.createdAt)}, ${m.name} wrote:\n${m.message}`)
    return `mailto:${m.email}?subject=${subject}&body=${body}`
  }

  /* ----- render ----- */
  if (loading) {
    return (
      <PageContainer>
        <PageHeader title="Messages" description="Contact form submissions from your customers." />
        <LoadingState label="Loading messages…" />
      </PageContainer>
    )
  }

  if (error && messages.length === 0) {
    return (
      <PageContainer>
        <PageHeader title="Messages" description="Contact form submissions from your customers." />
        <ErrorState message={error} onRetry={() => fetchMessages()} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Messages"
        description={
          unreadCount > 0
            ? `${unreadCount} unread message${unreadCount === 1 ? '' : 's'} of ${messages.length}`
            : messages.length === 0
              ? 'Contact form submissions from your customers.'
              : `${messages.length} message${messages.length === 1 ? '' : 's'}, all read`
        }
        actions={
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchMessages(true)}>
            Refresh
          </Button>
        }
      />

      {/* Toolbar */}
      <Card className="mb-4" padded={false}>
        <div className="flex flex-col gap-3 p-3 sm:p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              aria-label="Search messages"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, subject or content…"
              className={cn(inputClassName, 'pl-9')}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.value
              const count =
                f.value === 'unread' ? unreadCount : f.value === 'all' ? messages.length : undefined
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium ring-1 ring-inset transition-colors',
                    active
                      ? 'bg-ink text-white ring-pine'
                      : 'bg-white text-muted ring-pine hover:bg-[#f6f7f4] hover:text-ink',
                  )}
                >
                  {f.label}
                  {count !== undefined && count > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[10px] font-semibold',
                        active ? 'bg-white/20 text-white' : f.value === 'unread' ? 'bg-[#edf7f2] text-pine' : 'bg-mist text-muted',
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
            <span className="ml-auto text-xs text-muted">
              {filtered.length} result{filtered.length === 1 ? '' : 's'}
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                onClick={() => {
                  setFilter('all')
                  setSearch('')
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Inbox */}
      <Card padded={false} className="overflow-hidden">
        <div className="grid min-h-[60vh] grid-cols-1 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          {/* List */}
          <div className={cn('border-line lg:border-r', selected ? 'hidden lg:block' : 'block')}>
            {filtered.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title={messages.length === 0 ? 'No messages yet' : 'No messages match your filters'}
                description={
                  messages.length === 0
                    ? 'Submissions from the website contact form will appear here.'
                    : 'Try a different search term or clear the filters.'
                }
                action={
                  hasActiveFilters ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setFilter('all')
                        setSearch('')
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto" role="list">
                {filtered.map((m) => {
                  const active = m.id === selectedId
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => openMessage(m)}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors focus:outline-none focus-visible:bg-[#f6f7f4]',
                          active ? 'bg-mist' : 'hover:bg-[#f6f7f4]',
                          !m.isRead && !active && 'bg-[#edf7f2]/40',
                        )}
                      >
                        <div
                          className={cn(
                            'mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                            m.isRead ? 'bg-mist text-muted' : 'bg-ink text-white',
                          )}
                        >
                          {initials(m.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className={cn('truncate text-sm', m.isRead ? 'font-medium text-ink' : 'font-semibold text-ink')}>
                              {m.name}
                            </p>
                            {m.isStarred && <Star className="h-3.5 w-3.5 flex-shrink-0 fill-amber-400 text-amber-400" />}
                            <span className="ml-auto flex-shrink-0 text-xs text-subtle" title={formatDateTime(m.createdAt)}>
                              {relativeDate(m.createdAt)}
                            </span>
                          </div>
                          <p className={cn('truncate text-sm', m.isRead ? 'text-muted' : 'font-medium text-ink')}>{m.subject}</p>
                          <p className="truncate text-xs text-muted">{m.message}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {!m.isRead && (
                              <span className="inline-flex h-2 w-2 rounded-full bg-pine" aria-label="Unread" />
                            )}
                            <Badge tone={STATUS_META[m.status]?.tone ?? 'slate'}>{STATUS_META[m.status]?.label ?? m.status}</Badge>
                            {m.priority === 'high' && <Badge tone="red">High priority</Badge>}
                          </div>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Detail */}
          <div className={cn('min-w-0', selected ? 'block' : 'hidden lg:block')}>
            {!selected ? (
              <EmptyState
                icon={MailOpen}
                title="Select a message"
                description="Choose a message from the list to read it and reply."
                className="h-full"
              />
            ) : (
              <MessageDetail
                message={selected}
                busy={busy}
                onBack={() => setSelectedId(null)}
                onToggleRead={() => toggleRead(selected)}
                onToggleStar={() => toggleStar(selected)}
                onSetStatus={(s) => setStatus(selected, s)}
                onSetPriority={(p) => setPriority(selected, p)}
                onArchive={() => archive(selected)}
                onDelete={() => remove(selected)}
                onReply={() => markResponded(selected)}
                mailtoHref={mailtoHref(selected)}
              />
            )}
          </div>
        </div>
      </Card>
    </PageContainer>
  )
}

/* ---------------------------------------------------------------------------
 * Detail pane
 * ------------------------------------------------------------------------- */

function MessageDetail({
  message: m,
  busy,
  onBack,
  onToggleRead,
  onToggleStar,
  onSetStatus,
  onSetPriority,
  onArchive,
  onDelete,
  onReply,
  mailtoHref,
}: {
  message: ContactMessage
  busy: string | null
  onBack: () => void
  onToggleRead: () => void
  onToggleStar: () => void
  onSetStatus: (s: MessageStatus) => void
  onSetPriority: (p: MessagePriority) => void
  onArchive: () => void
  onDelete: () => void
  onReply: () => void
  mailtoHref: string
}) {
  const is = (action: string) => busy === `${m.id}:${action}`
  const anyBusy = busy !== null && busy.startsWith(`${m.id}:`)

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-line px-4 py-3 sm:px-6">
        <div className="mb-3 flex items-center gap-2 lg:hidden">
          <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack}>
            Back to inbox
          </Button>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-semibold text-ink">{m.subject}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span className="font-medium text-ink">{m.name}</span>
              <a href={`mailto:${m.email}`} className="max-w-full truncate text-muted hover:text-ink hover:underline">
                {m.email}
              </a>
              <span className="text-subtle">·</span>
              <time dateTime={m.createdAt} className="text-muted" title={formatDateTime(m.createdAt)}>
                {formatDateTime(m.createdAt)} ({relativeDate(m.createdAt)})
              </time>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone={STATUS_META[m.status]?.tone ?? 'slate'}>{STATUS_META[m.status]?.label ?? m.status}</Badge>
              <Badge tone={PRIORITY_META[m.priority]?.tone ?? 'slate'}>{PRIORITY_META[m.priority]?.label ?? m.priority} priority</Badge>
              {m.respondedAt && (
                <Badge tone="green">
                  <Check className="h-3 w-3" /> Replied {relativeDate(m.respondedAt)}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              aria-label={m.isStarred ? 'Unstar message' : 'Star message'}
              title={m.isStarred ? 'Unstar' : 'Star'}
              loading={is('star')}
              disabled={anyBusy}
              onClick={onToggleStar}
            >
              <Star className={cn('h-4 w-4', m.isStarred && 'fill-amber-400 text-amber-400')} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={m.isRead ? 'Mark as unread' : 'Mark as read'}
              title={m.isRead ? 'Mark as unread' : 'Mark as read'}
              loading={is('read')}
              disabled={anyBusy}
              onClick={onToggleRead}
            >
              {m.isRead ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
            </Button>
            {m.status === 'resolved' ? (
              <Button
                variant="ghost"
                size="sm"
                aria-label="Restore from archive"
                title="Restore"
                loading={is('status')}
                disabled={anyBusy}
                onClick={() => onSetStatus('in_progress')}
              >
                <ArchiveRestore className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                aria-label="Archive message"
                title="Archive"
                loading={is('status')}
                disabled={anyBusy}
                onClick={onArchive}
              >
                <Archive className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-label="Delete message"
              title="Delete"
              disabled={anyBusy}
              onClick={onDelete}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-5 sm:px-6">
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{m.message}</p>
      </div>

      {/* Footer */}
      <div className="flex flex-col gap-3 border-t border-line bg-[#f6f7f4] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            Status
            <select
              aria-label="Message status"
              value={m.status}
              disabled={anyBusy}
              onChange={(e) => onSetStatus(e.target.value as MessageStatus)}
              className={cn(inputClassName, 'h-8 w-auto py-0 text-xs')}
            >
              <option value="new">New</option>
              <option value="in_progress">In progress</option>
              <option value="resolved">Archived / resolved</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            Priority
            <select
              aria-label="Message priority"
              value={m.priority}
              disabled={anyBusy}
              onChange={(e) => onSetPriority(e.target.value as MessagePriority)}
              className={cn(inputClassName, 'h-8 w-auto py-0 text-xs')}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>
        <a
          href={mailtoHref}
          onClick={onReply}
          className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-char focus:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2"
        >
          <Reply className="h-4 w-4" />
          Reply by email
        </a>
      </div>
    </div>
  )
}
