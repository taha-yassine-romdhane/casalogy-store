"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  Check,
  Copy,
  Eye,
  FileImage,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PageContainer,
  PageHeader,
  StatCard,
  inputClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (mirrors GET /api/admin/images)
 * ------------------------------------------------------------------------- */

interface ImageFile {
  id: string
  filename: string
  originalName: string
  url: string
  size: number
  type: string
  uploadedAt: string
  isUsed: boolean
  usedIn: string[]
}

type UsageFilter = 'all' | 'used' | 'unused'

interface UploadItem {
  id: string
  name: string
  size: number
  status: 'pending' | 'uploading' | 'done' | 'error'
  error?: string
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

function formatBytes(bytes: number) {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatDateTime(value: string) {
  const d = new Date(value)
  return `${formatDate(value)}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  document.execCommand('copy')
  document.body.removeChild(ta)
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function ImagesPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [images, setImages] = useState<ImageFile[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounced(search)
  const [usageFilter, setUsageFilter] = useState<UsageFilter>('all')
  const [preview, setPreview] = useState<ImageFile | null>(null)
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Upload state
  const [dragOver, setDragOver] = useState(false)
  const [queue, setQueue] = useState<UploadItem[]>([])
  const uploading = queue.some((q) => q.status === 'uploading' || q.status === 'pending')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)

  const fetchImages = useCallback(async (silent = false) => {
    try {
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError(null)
      const res = await fetch('/api/admin/images', { cache: 'no-store' })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Failed to load images (${res.status})`)
      }
      const data = (await res.json()) as ImageFile[]
      setImages(Array.isArray(data) ? data : [])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load images'
      if (silent) toast.error('Could not refresh the media library', `${message}. The grid below may be out of date.`)
      else setError(message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    fetchImages()
  }, [fetchImages])

  /* ----- derived ----- */
  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return images.filter((img) => {
      if (usageFilter === 'used' && !img.isUsed) return false
      if (usageFilter === 'unused' && img.isUsed) return false
      if (!q) return true
      return img.filename.toLowerCase().includes(q) || img.originalName.toLowerCase().includes(q)
    })
  }, [images, debouncedSearch, usageFilter])

  const usedCount = useMemo(() => images.filter((i) => i.isUsed).length, [images])
  const unusedCount = images.length - usedCount

  const totalSize = useMemo(() => images.reduce((sum, img) => sum + img.size, 0), [images])

  /* ----- uploads (API accepts one file per request, so we loop) ----- */
  const uploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList)
      if (files.length === 0) return

      const items: UploadItem[] = files.map((f, i) => {
        let err: string | undefined
        if (!ALLOWED_TYPES.includes(f.type)) err = 'Unsupported type (JPEG, PNG, GIF, WebP only)'
        else if (f.size > MAX_SIZE) err = `Too large (${formatBytes(f.size)}, max 5 MB)`
        return {
          id: `${Date.now()}-${i}-${f.name}`,
          name: f.name,
          size: f.size,
          status: err ? 'error' : 'pending',
          error: err,
        }
      })
      setQueue((prev) => [...prev.filter((p) => p.status === 'uploading' || p.status === 'pending'), ...items])

      let okCount = 0
      let failCount = items.filter((i) => i.status === 'error').length

      for (let i = 0; i < files.length; i++) {
        const item = items[i]
        if (item.status === 'error') continue
        setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading' } : q)))
        try {
          const formData = new FormData()
          formData.append('file', files[i])
          const res = await fetch('/api/admin/upload', { method: 'POST', body: formData })
          const body = await res.json().catch(() => ({}))
          if (!res.ok) throw new Error(body.error || `Upload failed (${res.status})`)
          okCount++
          setQueue((prev) => prev.map((q) => (q.id === item.id ? { ...q, status: 'done' } : q)))
        } catch (err) {
          failCount++
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'error', error: err instanceof Error ? err.message : 'Upload failed' } : q)),
          )
        }
      }

      if (okCount > 0) {
        toast.success(`Uploaded ${okCount} image${okCount === 1 ? '' : 's'}`, failCount > 0 ? `${failCount} failed` : undefined)
        await fetchImages(true)
      } else if (failCount > 0) {
        toast.error(`Could not upload ${failCount} file${failCount === 1 ? '' : 's'}`, 'Check the file type and size.')
      }

      // Clear finished items after a short delay, keep errors visible until dismissed
      setTimeout(() => setQueue((prev) => prev.filter((q) => q.status !== 'done')), 2500)
    },
    [fetchImages, toast],
  )

  const onDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepth.current++
    setDragOver(true)
  }
  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepth.current--
    if (dragDepth.current <= 0) {
      dragDepth.current = 0
      setDragOver(false)
    }
  }
  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepth.current = 0
    setDragOver(false)
    if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files)
  }

  /* ----- actions ----- */
  const handleCopy = async (img: ImageFile) => {
    const absolute = typeof window !== 'undefined' ? `${window.location.origin}${img.url}` : img.url
    try {
      await copyText(absolute)
      setCopiedUrl(img.url)
      toast.success('URL copied', absolute)
      setTimeout(() => setCopiedUrl((c) => (c === img.url ? null : c)), 2000)
    } catch {
      toast.error('Could not copy to clipboard')
    }
  }

  const handleDelete = async (img: ImageFile) => {
    const ok = await confirm({
      title: img.isUsed ? 'Delete an image that is in use?' : 'Delete this image?',
      description: img.isUsed
        ? `"${img.originalName}" (${formatBytes(img.size)}) is currently used in: ${img.usedIn.join(', ') || 'the store'}. Deleting it removes the file from the server and those places will show a broken image.`
        : `"${img.originalName}" (${formatBytes(img.size)}) will be permanently removed from the server. "Unused" only covers products, categories, the homepage, logos, community and testimonials, so check it is not used anywhere else first.`,
      confirmLabel: img.isUsed ? 'Delete anyway' : 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        setDeletingId(img.id)
        try {
          const res = await fetch(`/api/admin/images?filename=${encodeURIComponent(img.filename)}`, { method: 'DELETE' })
          if (!res.ok) {
            const body = await res.json().catch(() => ({}))
            throw new Error(body.error || `Delete failed (${res.status})`)
          }
        } finally {
          setDeletingId(null)
        }
      },
    })
    if (ok) {
      setImages((prev) => prev.filter((i) => i.id !== img.id))
      if (preview?.id === img.id) setPreview(null)
      toast.success('Image deleted')
    }
  }

  /* ----- render ----- */
  const header = (
    <PageHeader
      title="Media Library"
      description="Images uploaded to /public/uploads. Copy a URL to use it in products, categories or pages."
      actions={
        <>
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchImages(true)}>
            Refresh
          </Button>
          <Button icon={Upload} onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            Upload images
          </Button>
        </>
      }
    />
  )

  if (loading) {
    return (
      <PageContainer>
        {header}
        <LoadingState label="Loading media…" />
      </PageContainer>
    )
  }

  if (error && images.length === 0) {
    return (
      <PageContainer>
        {header}
        <ErrorState message={error} onRetry={() => fetchImages()} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      {header}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) uploadFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total images" value={images.length} icon={ImageIcon} color="slate" />
        <StatCard label="Total size" value={formatBytes(totalSize)} icon={FileImage} color="sky" />
        <StatCard label="In use" value={usedCount} icon={Check} color="emerald" />
        <StatCard label="Unused" value={unusedCount} icon={Trash2} color="amber" />
      </div>

      {/* Upload area */}
      <div
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        className={cn(
          'mb-6 rounded-xl border-2 border-dashed p-6 text-center transition-colors',
          dragOver ? 'border-ink bg-mist' : 'border-field bg-white hover:border-field',
          uploading && 'pointer-events-none opacity-70',
        )}
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="mx-auto flex w-full max-w-md cursor-pointer flex-col items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-pine"
        >
          <div className={cn('mb-3 flex h-12 w-12 items-center justify-center rounded-full', dragOver ? 'bg-ink text-white' : 'bg-mist text-muted')}>
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          </div>
          <p className="text-sm font-medium text-ink">
            {uploading ? 'Uploading…' : dragOver ? 'Drop to upload' : 'Drag & drop images here, or click to browse'}
          </p>
          <p className="mt-1 text-xs text-muted">JPEG, PNG, GIF or WebP · up to 5 MB each · multiple files supported</p>
        </button>

        {queue.length > 0 && (
          <ul className="mx-auto mt-4 max-w-xl space-y-1.5 text-left">
            {queue.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line bg-[#f6f7f4] px-3 py-2 text-xs sm:flex-nowrap">
                {q.status === 'uploading' && <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin text-muted" />}
                {q.status === 'pending' && <div className="h-4 w-4 flex-shrink-0 rounded-full border-2 border-field" />}
                {q.status === 'done' && <Check className="h-4 w-4 flex-shrink-0 text-pine" />}
                {q.status === 'error' && <X className="h-4 w-4 flex-shrink-0 text-red-600" />}
                <span className="min-w-0 flex-1 truncate font-medium text-ink">{q.name}</span>
                <span className="flex-shrink-0 text-muted">{formatBytes(q.size)}</span>
                {q.status === 'error' && (
                  <>
                    <span className="order-last w-full text-red-600 sm:order-none sm:w-auto sm:flex-shrink-0">{q.error}</span>
                    <button
                      type="button"
                      aria-label="Dismiss"
                      onClick={() => setQueue((prev) => prev.filter((x) => x.id !== q.id))}
                      className="flex-shrink-0 rounded p-0.5 text-subtle hover:bg-stone hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              aria-label="Search images by filename"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by filename…"
              className={cn(inputClassName, 'pl-9')}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted">
              {filtered.length === images.length
                ? `${images.length} image${images.length === 1 ? '' : 's'}`
                : `${filtered.length} of ${images.length} images`}
            </span>
            {search.trim() && (
              <Button variant="ghost" size="sm" icon={X} onClick={() => setSearch('')}>
                Clear
              </Button>
            )}
          </div>
        </div>
        {/* Usage filter pills */}
        <div className="flex items-center gap-1 w-fit bg-mist rounded-xl p-1">
          {([
            { key: 'all', label: `All (${images.length})` },
            { key: 'used', label: `In use (${usedCount})` },
            { key: 'unused', label: `Unused (${unusedCount})` },
          ] as { key: UsageFilter; label: string }[]).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setUsageFilter(key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                usageFilter === key ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={ImageIcon}
            title={images.length === 0 ? 'No images yet' : 'No images match your filters'}
            description={
              images.length === 0
                ? 'Upload your first image using the area above or the Upload button.'
                : 'Try a different filename or clear the search and usage filter.'
            }
            action={
              images.length === 0 ? (
                <Button icon={Upload} onClick={() => fileInputRef.current?.click()}>
                  Upload your first image
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('')
                    setUsageFilter('all')
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {filtered.map((img) => {
            const deleting = deletingId === img.id
            const copied = copiedUrl === img.url
            return (
              <div
                key={img.id}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md',
                  deleting && 'opacity-50',
                )}
              >
                <button
                  type="button"
                  onClick={() => setPreview(img)}
                  aria-label={`Preview ${img.originalName}`}
                  className="relative aspect-square w-full overflow-hidden bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pine"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.originalName} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                  <div className="absolute inset-0 flex items-center justify-center bg-ink/0 transition-colors group-hover:bg-ink/30">
                    <Eye className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                  {img.isUsed ? (
                    <span
                      className="absolute bottom-1.5 left-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-pine text-white"
                      title={img.usedIn.length > 0 ? `Used in: ${img.usedIn.join(', ')}` : 'In use'}
                    >
                      In use
                    </span>
                  ) : (
                    <span className="absolute bottom-1.5 left-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-ink/70 text-white">
                      Unused
                    </span>
                  )}
                </button>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <p className="truncate text-sm font-medium text-ink" title={img.filename}>
                    {img.originalName}
                  </p>
                  <p className="text-xs text-muted">
                    {formatBytes(img.size)} · {formatDate(img.uploadedAt)}
                  </p>
                  <div className="mt-2 flex items-center gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={copied ? Check : Copy}
                      onClick={() => handleCopy(img)}
                      className={cn('flex-1', copied && 'border-[#cae1d6] text-pine')}
                    >
                      {copied ? 'Copied' : 'Copy URL'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${img.originalName}`}
                      title="Delete"
                      loading={deleting}
                      disabled={deletingId !== null}
                      onClick={() => handleDelete(img)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      {!deleting && <Trash2 className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Preview modal */}
      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.originalName}
        description={
          preview
            ? `${preview.filename} · ${formatBytes(preview.size)} · ${preview.type} · ${formatDateTime(preview.uploadedAt)}${preview.isUsed && preview.usedIn.length > 0 ? ` · Used in: ${preview.usedIn.join(', ')}` : preview.isUsed ? ' · In use' : ' · Unused'}`
            : undefined
        }
        size="xl"
        footer={
          preview ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md bg-mist px-2 py-1 text-xs text-ink">{preview.url}</code>
              <div className="flex items-center gap-2">
                <Button variant="secondary" icon={copiedUrl === preview.url ? Check : Copy} onClick={() => handleCopy(preview)}>
                  {copiedUrl === preview.url ? 'Copied' : 'Copy URL'}
                </Button>
                <Button variant="danger" icon={Trash2} onClick={() => handleDelete(preview)} loading={deletingId === preview.id}>
                  Delete
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {preview && (
          <div className="flex items-center justify-center rounded-lg bg-mist p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt={preview.originalName} className="max-h-[65vh] w-auto max-w-full rounded-md object-contain" />
          </div>
        )}
      </Modal>
    </PageContainer>
  )
}
