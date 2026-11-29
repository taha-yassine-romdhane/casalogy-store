"use client"

import { useCallback, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  CloudUpload,
  Database,
  Download,
  HardDrive,
  ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  ScanSearch,
  Square,
  X,
  ZoomIn,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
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

// ─── Types ───────────────────────────────────────────────────────────────────

interface CompressResult {
  originalSize: number
  compressedSize: number
  compressedDataUrl: string
  width: number
  height: number
}

interface PlatformImage {
  id: string
  filename: string
  originalName: string
  url: string
  size: number
  type: string
  isUsed: boolean
  usedIn: string[]
}

type ItemStatus = 'idle' | 'compressing' | 'ready' | 'uploading' | 'replaced' | 'error'

interface BulkItem {
  image: PlatformImage
  selected: boolean
  status: ItemStatus
  result?: CompressResult
  error?: string
}

// ─── Constants ────────────────────────────────────────────────────────────────
const LARGE_KB = 300
const PAGE_SIZE = 24
const MAX_SINGLE_BYTES = 20 * 1024 * 1024

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmt(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const isLarge = (image: PlatformImage) => image.size > LARGE_KB * 1024
const savingPct = (r: CompressResult) => Math.round((1 - r.compressedSize / r.originalSize) * 100)
const errorMessage = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)

function dimensionError(value: number, min: number, max: number) {
  if (!Number.isInteger(value) || value < min || value > max) {
    return `Enter a whole number between ${min} and ${max}.`
  }
  return undefined
}

async function compressBlob(
  blob: Blob, quality: number, maxDim: number
): Promise<CompressResult> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions)
  let { width, height } = bitmap
  if (width > maxDim || height > maxDim) {
    const r = Math.min(maxDim / width, maxDim / height)
    width = Math.round(width * r)
    height = Math.round(height * r)
  }
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  // Keep the file's own format: the result is saved back under the same filename
  const mime = blob.type === 'image/png' ? 'image/png' : blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg'
  const dataUrl = canvas.toDataURL(mime, quality / 100)
  if (!dataUrl.startsWith(`data:${mime}`)) {
    throw new Error('This browser cannot save WebP images. Open this page in Chrome to compress this file.')
  }
  const b64 = dataUrl.split(',')[1]
  return { originalSize: blob.size, compressedSize: Math.round(b64.length * 3 / 4), compressedDataUrl: dataUrl, width, height }
}

function dl(dataUrl: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataUrl; a.download = filename; a.click()
}

// ─── Local UI bits (not in the shared kit) ───────────────────────────────────

/** Segmented control used for the page tabs and small view switches. */
function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = 'md',
}: {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string; icon?: React.ComponentType<{ className?: string }>; iconOnly?: boolean }[]
  label: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-line bg-white p-1 shadow-sm">
      {options.map(({ value: v, label: text, icon: Icon, iconOnly }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          aria-label={iconOnly ? text : undefined}
          title={iconOnly ? text : undefined}
          onClick={() => onChange(v)}
          className={cn(
            'inline-flex items-center gap-2 rounded-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pine',
            size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-4 text-sm',
            value === v ? 'bg-ink text-white' : 'text-muted hover:bg-mist hover:text-ink',
          )}
        >
          {Icon && <Icon className="h-4 w-4" />}
          {!iconOnly && text}
        </button>
      ))}
    </div>
  )
}

function QualityField({ id, value, onChange, disabled }: { id: string; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <Field label={`Quality: ${value}%`} htmlFor={id} hint="Lower gives a smaller file, higher keeps the image sharper. 80% suits most photos.">
      <input
        id={id}
        type="range"
        min={10}
        max={100}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        disabled={disabled}
        className="mt-1 block w-full accent-pine"
      />
    </Field>
  )
}

function StatusBadge({ item }: { item: BulkItem }) {
  if (item.status === 'replaced') {
    return (
      <Badge tone="green">
        <CheckCircle2 className="h-3 w-3" /> Replaced
      </Badge>
    )
  }
  if (item.status === 'ready' && item.result) {
    const saving = savingPct(item.result)
    return saving > 0 ? (
      <Badge tone="green">
        <CheckCircle2 className="h-3 w-3" /> {saving}% smaller
      </Badge>
    ) : (
      <Badge tone="amber">
        <AlertTriangle className="h-3 w-3" /> Not smaller
      </Badge>
    )
  }
  if (item.status === 'compressing') {
    return (
      <Badge tone="slate">
        <Loader2 className="h-3 w-3 animate-spin" /> Compressing
      </Badge>
    )
  }
  if (item.status === 'uploading') {
    return (
      <Badge tone="slate">
        <Loader2 className="h-3 w-3 animate-spin" /> Replacing
      </Badge>
    )
  }
  if (item.status === 'error') {
    return (
      <Badge tone="red">
        <AlertTriangle className="h-3 w-3" /> Failed
      </Badge>
    )
  }
  if (isLarge(item.image)) {
    return (
      <Badge tone="amber">
        <AlertTriangle className="h-3 w-3" /> Large
      </Badge>
    )
  }
  return <Badge tone="slate">Not compressed</Badge>
}

// ─── Platform Compressor ──────────────────────────────────────────────────────
function PlatformCompressor() {
  const toast = useToast()
  const confirm = useConfirm()

  const [items, setItems] = useState<BulkItem[]>([])
  const [scanned, setScanned] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [quality, setQuality] = useState(80)
  const [maxDim, setMaxDim] = useState(1920)
  const [running, setRunning] = useState(false)
  const [phase, setPhase] = useState<'compress' | 'upload'>('compress')
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [page, setPage] = useState(1)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const abortRef = useRef(false)
  const runningRef = useRef(false)

  const maxDimError = dimensionError(maxDim, 400, 6000)

  // ── Scan ──
  const scan = async () => {
    if (scanning || runningRef.current) return
    setScanning(true); setScanError(null); setItems([]); setPage(1)
    try {
      const res = await fetch('/api/admin/images')
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(
          res.status === 401 || res.status === 403
            ? 'Your admin session has expired. Sign in again, then scan.'
            : `The server could not list the uploaded images (${body?.error || `error ${res.status}`}).`,
        )
      }
      const all: PlatformImage[] = await res.json()
      const imgs = all.filter(i => ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(i.type))
      setItems(imgs.map(img => ({
        image: img,
        selected: img.size > LARGE_KB * 1024,
        status: 'idle',
      })))
      setScanned(true)
      const large = imgs.filter(isLarge).length
      if (imgs.length > 0) {
        toast.success(
          `Found ${plural(imgs.length, 'image')}`,
          large > 0
            ? `${large} over ${LARGE_KB} KB ${large === 1 ? 'is' : 'are'} selected and ready to compress.`
            : `None are over ${LARGE_KB} KB, so nothing needs compressing.`,
        )
      }
    } catch (e) {
      setScanError(errorMessage(e, 'Check your connection and scan again.'))
    } finally { setScanning(false) }
  }

  const toggle = (id: string) => setItems(p => p.map(it => it.image.id === id ? { ...it, selected: !it.selected } : it))
  const selectAll = (v: boolean) => setItems(p => p.map(it => ({ ...it, selected: v })))
  const selectLarge = () => setItems(p => p.map(it => ({ ...it, selected: it.image.size > LARGE_KB * 1024 })))
  const canToggle = (it: BulkItem) => it.status !== 'uploading' && it.status !== 'compressing' && it.status !== 'replaced'

  // ── Bulk compress ──
  const runCompress = async () => {
    if (runningRef.current || maxDimError) return
    const targets = items.filter(it => it.selected && it.status !== 'replaced')
    if (!targets.length) return
    runningRef.current = true
    setRunning(true); abortRef.current = false
    setPhase('compress'); setProgress({ done: 0, total: targets.length })
    setItems(p => p.map(it => it.selected && it.status !== 'replaced' ? { ...it, status: 'idle', result: undefined, error: undefined } : it))

    let done = 0
    let ok = 0
    let failed = 0
    for (const item of targets) {
      if (abortRef.current) break
      setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'compressing' } : it))
      try {
        const res = await fetch(item.image.url)
        if (!res.ok) throw new Error(`The image could not be downloaded (error ${res.status}).`)
        const blob = await res.blob()
        const result = await compressBlob(blob, quality, maxDim)
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'ready', result } : it))
        ok++
      } catch (e) {
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'error', error: errorMessage(e, 'The browser could not read this image.') } : it))
        failed++
      }
      done++; setProgress({ done, total: targets.length })
    }
    runningRef.current = false
    setRunning(false)

    const stopped = abortRef.current && done < targets.length
    const summary = `${plural(ok, 'image')} compressed${failed ? `, ${failed} failed` : ''}${stopped ? `, ${targets.length - done} skipped` : ''}.`
    const next = ok > 0 ? ' Nothing has changed on the server yet. Use "Replace on server" to apply.' : ''
    if (stopped) toast.info('Compression stopped', summary + next)
    else if (failed) toast.warning('Compression finished with errors', summary + next)
    else toast.success('Compression finished', summary + next)
  }

  // ── Replace on server ──
  const runReplace = async () => {
    if (runningRef.current) return
    const ready = items.filter(it => it.selected && it.status === 'ready' && it.result)
    // Only images that actually got smaller are worth replacing
    const targets = ready.filter(it => it.result!.compressedSize < it.result!.originalSize)
    const notSmaller = ready.length - targets.length
    if (!targets.length) {
      if (notSmaller > 0) toast.info('Nothing to replace', 'None of the selected images got smaller. Lower the quality or max size and compress again.')
      return
    }
    const confirmed = await confirm({
      title: `Replace ${plural(targets.length, 'image')} on the server?`,
      description: (
        <>
          <p>
            The original files are overwritten with the compressed versions and the change is live straight away. The
            originals are not kept, so this cannot be undone.
          </p>
          {notSmaller > 0 && (
            <p className="mt-2 font-medium text-amber-700">
              {notSmaller} more did not get smaller and will be left as they are.
            </p>
          )}
        </>
      ),
      confirmLabel: `Replace ${plural(targets.length, 'image')}`,
      tone: 'danger',
    })
    if (!confirmed || runningRef.current) return

    runningRef.current = true
    setRunning(true); abortRef.current = false
    setPhase('upload'); setProgress({ done: 0, total: targets.length })

    let done = 0
    let ok = 0
    let failed = 0
    for (const item of targets) {
      if (abortRef.current) break
      setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'uploading' } : it))
      try {
        const res = await fetch('/api/admin/compress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: item.image.filename, dataUrl: item.result!.compressedDataUrl }),
        })
        if (!res.ok) {
          const body = await res.json().catch(() => null)
          throw new Error(body?.error || `The server refused the file (error ${res.status}).`)
        }
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'replaced' } : it))
        ok++
      } catch (e) {
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'error', error: errorMessage(e, 'The upload failed. Check your connection.') } : it))
        failed++
      }
      done++; setProgress({ done, total: targets.length })
    }
    runningRef.current = false
    setRunning(false)

    const stopped = abortRef.current && done < targets.length
    const summary = `${plural(ok, 'image')} replaced${failed ? `, ${failed} failed and kept their original file` : ''}${stopped ? `, ${targets.length - done} not started` : ''}.`
    if (stopped) toast.info('Replacing stopped', summary)
    else if (failed) toast.warning('Replacing finished with errors', `${summary} Select the failed images and compress them again to retry.`)
    else toast.success('Images replaced', summary)
  }

  // ── Derived ──
  const displayed = showAll ? items : items.filter(it => it.image.size > LARGE_KB * 1024 || it.status !== 'idle' || it.selected)
  const totalPages = Math.max(1, Math.ceil(displayed.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = displayed.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const selected = items.filter(it => it.selected && it.status !== 'replaced')
  const readyItems = items.filter(it => it.status === 'ready')
  const replacedItems = items.filter(it => it.status === 'replaced')
  const failedItems = items.filter(it => it.status === 'error')
  const largeCount = items.filter(it => it.image.size > LARGE_KB * 1024).length
  const totalSaved = replacedItems.reduce((acc, it) => acc + (it.image.size - (it.result?.compressedSize ?? it.image.size)), 0)

  const progressPct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  const pagination = displayed.length > PAGE_SIZE && (
    <Pagination page={safePage} totalPages={totalPages} total={displayed.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
  )

  return (
    <div className="space-y-5">
      {/* ── Settings + Scan ── */}
      <Card>
        <CardHeader
          title="Compression settings"
          description="Applied to every image you compress below. Images are compressed in your browser first; nothing changes on the server until you replace them."
        />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_14rem_auto] lg:items-start">
          <QualityField id="bulk-quality" value={quality} onChange={setQuality} disabled={running} />
          <Field
            label="Longest side (px)"
            htmlFor="bulk-max-dim"
            error={maxDimError}
            hint="Bigger images are scaled down to this. Smaller ones keep their size."
          >
            <input
              id="bulk-max-dim"
              type="number"
              inputMode="numeric"
              value={Number.isNaN(maxDim) ? '' : maxDim}
              min={400}
              max={6000}
              onChange={e => setMaxDim(e.target.value === '' ? NaN : +e.target.value)}
              disabled={running}
              aria-invalid={Boolean(maxDimError)}
              className={inputClassName}
            />
          </Field>
          <div className="sm:col-span-2 lg:col-span-1 lg:pt-7">
            <Button icon={ScanSearch} loading={scanning} disabled={running} onClick={scan} className="w-full sm:w-auto">
              {scanning ? 'Scanning…' : scanned ? 'Scan again' : 'Scan images'}
            </Button>
          </div>
        </div>
      </Card>

      {/* ── States before there is a list ── */}
      {scanning && (
        <Card padded={false}>
          <LoadingState label="Scanning the uploaded images…" className="min-h-[16rem]" />
        </Card>
      )}

      {!scanning && scanError && (
        <Card padded={false}>
          <ErrorState title="Could not scan the images" message={scanError} onRetry={scan} className="min-h-[16rem] px-6" />
        </Card>
      )}

      {!scanning && !scanError && items.length === 0 && (
        <Card padded={false}>
          {scanned ? (
            <EmptyState
              icon={ImageIcon}
              title="No images to compress"
              description="The scan found no JPG, PNG or WebP files in the store's uploads. Upload product images first, then scan again."
              action={<Button variant="secondary" icon={ScanSearch} onClick={scan}>Scan again</Button>}
            />
          ) : (
            <EmptyState
              icon={Database}
              title="Scan the store's images to start"
              description={`The scan lists every uploaded JPG, PNG and WebP image and selects the ones over ${LARGE_KB} KB, which slow the storefront down the most.`}
              action={<Button icon={ScanSearch} onClick={scan}>Scan images</Button>}
            />
          )}
        </Card>
      )}

      {items.length > 0 && (
        <>
          {/* ── Stats row ── */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Images found" value={items.length} icon={ImageIcon} color="slate" />
            <StatCard label={`Large (over ${LARGE_KB} KB)`} value={largeCount} icon={AlertTriangle} color="amber" />
            <StatCard label="Compressed, not yet replaced" value={readyItems.length} icon={ZoomIn} color="slate" />
            <StatCard
              label="Replaced on server"
              value={replacedItems.length}
              icon={HardDrive}
              color="emerald"
              hint={replacedItems.length > 0 ? `${fmt(Math.max(0, totalSaved))} saved` : undefined}
            />
          </div>

          {/* ── Toolbar ── */}
          <Card padded={false} className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={selectLarge}>
                Select large ({largeCount})
              </Button>
              <Button variant="secondary" size="sm" onClick={() => selectAll(true)}>
                Select all
              </Button>
              <Button variant="secondary" size="sm" onClick={() => selectAll(false)} disabled={selected.length === 0}>
                Select none
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { setShowAll(v => !v); setPage(1) }}>
                {showAll ? 'Show large only' : `Show all ${items.length}`}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                label="Layout"
                size="sm"
                value={view}
                onChange={setView}
                options={[
                  { value: 'grid', label: 'Grid view', icon: LayoutGrid, iconOnly: true },
                  { value: 'list', label: 'List view', icon: List, iconOnly: true },
                ]}
              />

              <Button
                icon={ZoomIn}
                loading={running && phase === 'compress'}
                disabled={running || selected.length === 0 || Boolean(maxDimError)}
                onClick={runCompress}
                title={selected.length === 0 ? 'Select at least one image first' : undefined}
              >
                Compress ({selected.length})
              </Button>

              {readyItems.length > 0 && (
                <Button icon={CloudUpload} loading={running && phase === 'upload'} disabled={running} onClick={runReplace}>
                  Replace on server ({readyItems.length})
                </Button>
              )}

              {running && (
                <Button variant="secondary" icon={X} onClick={() => { abortRef.current = true }}>
                  Stop
                </Button>
              )}
            </div>
          </Card>

          {/* ── Progress bar ── */}
          {running && (
            <Card padded={false} className="space-y-2 px-5 py-4" >
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm" role="status">
                <span className="font-medium text-ink">
                  {phase === 'compress' ? 'Compressing images…' : 'Replacing images on the server…'}
                </span>
                <span className="font-semibold text-ink">{progress.done} of {progress.total} ({progressPct}%)</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-mist">
                <div className="h-full rounded-full bg-pine transition-all duration-300" style={{ width: `${progressPct}%` }} />
              </div>
              <p className="text-xs text-muted">Keep this tab open until it finishes. Stop ends the run after the current image.</p>
            </Card>
          )}

          {/* ── Result summaries ── */}
          {replacedItems.length > 0 && !running && (
            <div className="flex items-start gap-3 rounded-xl border border-[#cae1d6] bg-[#edf7f2] px-5 py-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-pine" />
              <p className="text-sm text-ink">
                <span className="font-semibold">{plural(replacedItems.length, 'image')} replaced on the server.</span>
                {' '}Disk space saved: <span className="font-semibold">{fmt(Math.max(0, totalSaved))}</span>.
                {' '}The smaller files are live now.
              </p>
            </div>
          )}

          {failedItems.length > 0 && !running && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3" role="alert">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
              <p className="text-sm text-red-700">
                <span className="font-semibold">{plural(failedItems.length, 'image')} failed.</span>
                {' '}Their files on the server were not changed. Switch to the list view to see why, then select them and compress again to retry.
              </p>
            </div>
          )}

          {/* ── Image grid/list ── */}
          {displayed.length === 0 ? (
            <Card padded={false}>
              <EmptyState
                icon={CheckCircle2}
                title={`No images over ${LARGE_KB} KB`}
                description="Every image is already a reasonable size. You can still show all images and pick some to compress."
                action={<Button variant="secondary" onClick={() => { setShowAll(true); setPage(1) }}>Show all {items.length} images</Button>}
              />
            </Card>
          ) : view === 'grid' ? (
            <>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {pageItems.map(item => {
                  const large = isLarge(item.image)
                  const isSelected = item.selected && item.status !== 'replaced'
                  return (
                    <li key={item.image.id} className="min-w-0">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        disabled={!canToggle(item)}
                        onClick={() => toggle(item.image.id)}
                        title={item.status === 'error' ? item.error : item.image.originalName}
                        className={cn(
                          'group relative block w-full overflow-hidden rounded-xl border bg-white text-left shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2',
                          item.status === 'error'
                            ? 'border-red-300'
                            : isSelected || item.status === 'replaced'
                              ? 'border-pine ring-1 ring-pine'
                              : 'border-line hover:border-field',
                        )}
                      >
                        <div className="relative aspect-square overflow-hidden bg-stone">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.image.url} alt="" className="h-full w-full object-cover" loading="lazy" />

                          {(item.status === 'compressing' || item.status === 'uploading') && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                              <Loader2 className="h-6 w-6 animate-spin text-pine" />
                            </div>
                          )}

                          {item.status === 'replaced' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-pine/20">
                              <CheckCircle2 className="h-8 w-8 text-pine" />
                            </div>
                          )}

                          {item.status !== 'replaced' && (
                            <span className="absolute left-2 top-2 rounded bg-white/90 p-0.5 shadow-sm">
                              {item.selected
                                ? <CheckSquare className="h-4 w-4 text-pine" />
                                : <Square className="h-4 w-4 text-subtle" />}
                            </span>
                          )}
                        </div>

                        <div className="space-y-1.5 p-2.5">
                          <p className="truncate text-xs font-medium text-ink">{item.image.originalName}</p>
                          <p className="flex flex-wrap items-center gap-x-1.5 text-xs">
                            <span className={cn('font-semibold', large ? 'text-amber-700' : 'text-muted')}>{fmt(item.image.size)}</span>
                            {item.result && item.status !== 'idle' && (
                              <span className="font-semibold text-pine">→ {fmt(item.result.compressedSize)}</span>
                            )}
                          </p>
                          <StatusBadge item={item} />
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {pagination && <Card padded={false} className="[&>div]:border-t-0">{pagination}</Card>}
            </>
          ) : (
            <TableWrapper>
              <table className={tableClassName}>
                <thead>
                  <tr>
                    <th className={cn(thClassName, 'w-10')}><span className="sr-only">Selected</span></th>
                    <th className={thClassName}>Image</th>
                    <th className={cn(thClassName, 'text-right')}>Current size</th>
                    <th className={cn(thClassName, 'text-right')}>Compressed</th>
                    <th className={thClassName}>Status</th>
                    <th className={cn(thClassName, 'text-right')}>Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pageItems.map(item => {
                    const large = isLarge(item.image)
                    const isSelected = item.selected && item.status !== 'replaced'
                    const toggleable = canToggle(item)
                    return (
                      <tr
                        key={item.image.id}
                        onClick={() => toggleable && toggle(item.image.id)}
                        className={cn('transition-colors', toggleable && 'cursor-pointer hover:bg-[#f6f7f4]', isSelected && 'bg-[#edf7f2]/50')}
                      >
                        <td className={tdClassName}>
                          {item.status === 'replaced' ? (
                            <CheckCircle2 className="h-4 w-4 text-pine" aria-label="Replaced" />
                          ) : (
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={item.selected}
                              aria-label={`Select ${item.image.originalName}`}
                              disabled={!toggleable}
                              onClick={e => { e.stopPropagation(); toggle(item.image.id) }}
                              className="-m-1 rounded p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50"
                            >
                              {item.selected
                                ? <CheckSquare className="h-4 w-4 text-pine" />
                                : <Square className="h-4 w-4 text-subtle" />}
                            </button>
                          )}
                        </td>
                        <td className={tdClassName}>
                          <div className="flex items-center gap-3">
                            <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg border border-line bg-stone">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={item.image.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                            </div>
                            <div className="min-w-0">
                              <p className="max-w-[16rem] truncate text-sm font-medium text-ink" title={item.image.originalName}>{item.image.originalName}</p>
                              <p className="max-w-[16rem] truncate text-xs text-subtle">{item.image.usedIn[0] ?? 'Not used anywhere'}</p>
                            </div>
                          </div>
                        </td>
                        <td className={cn(tdClassName, 'whitespace-nowrap text-right text-xs font-semibold', large ? 'text-amber-700' : 'text-muted')}>
                          {fmt(item.image.size)}
                        </td>
                        <td className={cn(tdClassName, 'whitespace-nowrap text-right text-xs')}>
                          {item.result ? (
                            <span className="font-semibold text-pine">
                              {fmt(item.result.compressedSize)}
                              {savingPct(item.result) > 0 && ` (−${savingPct(item.result)}%)`}
                            </span>
                          ) : (
                            <span className="text-subtle">—</span>
                          )}
                        </td>
                        <td className={tdClassName}>
                          <StatusBadge item={item} />
                          {item.status === 'error' && item.error && (
                            <p className="mt-1 max-w-[16rem] text-xs text-red-600">{item.error}</p>
                          )}
                        </td>
                        <td className={cn(tdClassName, 'text-right')}>
                          {item.result && (item.status === 'ready' || item.status === 'replaced') ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={Download}
                              onClick={e => { e.stopPropagation(); dl(item.result!.compressedDataUrl, item.image.filename) }}
                              aria-label={`Download compressed ${item.image.originalName}`}
                              title="Download the compressed file"
                            />
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {pagination}
            </TableWrapper>
          )}
        </>
      )}
    </div>
  )
}

// ─── Single Image Compressor ──────────────────────────────────────────────────
function SingleCompressor() {
  const toast = useToast()

  const [dragging, setDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [result, setResult] = useState<CompressResult | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [quality, setQuality] = useState(80)
  const [maxDim, setMaxDim] = useState(1920)
  const [tab, setTab] = useState<'original' | 'compressed'>('original')
  const inputRef = useRef<HTMLInputElement>(null)

  const maxDimError = dimensionError(maxDim, 100, 8000)

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith('image/')) {
      setFileError(`"${f.name}" is not an image. Choose a JPG, PNG or WebP file.`)
      return
    }
    if (f.size > MAX_SINGLE_BYTES) {
      setFileError(`"${f.name}" is ${fmt(f.size)}. The limit is 20 MB, so choose a smaller file.`)
      return
    }
    setFileError(null)
    setPreviewUrl(URL.createObjectURL(f)); setFile(f); setResult(null); setTab('original')
  }, [])

  const compress = async () => {
    if (!file || compressing || maxDimError) return
    setCompressing(true)
    try {
      const blob = new Blob([await file.arrayBuffer()], { type: file.type })
      const r = await compressBlob(blob, quality, maxDim)
      setResult(r); setTab('compressed')
      const pct = savingPct(r)
      if (pct > 0) {
        toast.success('Image compressed', `${fmt(r.originalSize)} down to ${fmt(r.compressedSize)} (${pct}% smaller). Download it to keep it.`)
      } else {
        toast.warning('The image did not get smaller', 'Lower the quality or the longest side and compress again.')
      }
    } catch {
      toast.error('Could not compress this image', 'The browser could not read the file. It may be damaged or in an unsupported format. Try another file.')
    } finally { setCompressing(false) }
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null); setFile(null); setResult(null); setFileError(null); setTab('original')
  }
  const savings = result ? savingPct(result) : 0
  const ext = file?.type === 'image/png' ? 'png' : 'jpg'
  const outName = file ? file.name.replace(/\.[^.]+$/, '') + '_compressed.' + ext : ''

  if (!file) {
    return (
      <div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Image to compress"
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) handleFile(f) }}
        />
        <button
          type="button"
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex w-full flex-col items-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pine sm:py-20',
            dragging ? 'border-pine bg-[#edf7f2]' : fileError ? 'border-red-300 bg-white' : 'border-field bg-white hover:border-pine hover:bg-mist',
          )}
        >
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-mist text-subtle">
            <ImageIcon className="h-7 w-7" />
          </span>
          <span className="text-base font-semibold text-ink">Drop an image here, or click to choose one</span>
          <span className="mt-1 max-w-sm text-sm text-muted">
            JPG, PNG or WebP, up to 20 MB. The image stays in your browser: nothing is uploaded to the store.
          </span>
        </button>
        {fileError && <p role="alert" className="mt-2 text-sm text-red-600">{fileError}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Compression settings"
          description={`${file.name} · ${fmt(file.size)}`}
          actions={
            <Button variant="ghost" size="sm" icon={X} onClick={reset} disabled={compressing}>
              Choose another image
            </Button>
          }
        />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <QualityField id="single-quality" value={quality} onChange={setQuality} disabled={compressing} />
          <Field
            label="Longest side (px)"
            htmlFor="single-max-dim"
            error={maxDimError}
            hint="Bigger images are scaled down to this. Smaller ones keep their size."
          >
            <input
              id="single-max-dim"
              type="number"
              inputMode="numeric"
              value={Number.isNaN(maxDim) ? '' : maxDim}
              min={100}
              max={8000}
              onChange={e => setMaxDim(e.target.value === '' ? NaN : +e.target.value)}
              disabled={compressing}
              aria-invalid={Boolean(maxDimError)}
              className={inputClassName}
            />
          </Field>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button icon={ZoomIn} loading={compressing} disabled={Boolean(maxDimError)} onClick={compress}>
            {compressing ? 'Compressing…' : result ? 'Compress again' : 'Compress'}
          </Button>
          {result && (
            <Button variant="secondary" icon={Download} disabled={compressing} onClick={() => dl(result.compressedDataUrl, outName)}>
              Download ({fmt(result.compressedSize)})
            </Button>
          )}
        </div>
      </Card>

      {result && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Original" value={fmt(result.originalSize)} />
          <StatCard label="Compressed" value={fmt(result.compressedSize)} hint={`${result.width} × ${result.height} px`} />
          <StatCard
            label="Saved"
            value={savings > 0 ? `${savings}%` : '0%'}
            hint={savings > 0 ? `${fmt(result.originalSize - result.compressedSize)} smaller` : 'Try a lower quality'}
          />
        </div>
      )}

      <Card>
        {result && (
          <div className="mb-4">
            <Segmented
              label="Preview"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'original', label: 'Original' },
                { value: 'compressed', label: 'Compressed' },
              ]}
            />
          </div>
        )}
        <div className="flex min-h-[280px] items-center justify-center overflow-hidden rounded-lg bg-stone">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {tab === 'original' && previewUrl && <img src={previewUrl} alt="Original image" className="max-h-[480px] max-w-full object-contain" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {tab === 'compressed' && result && <img src={result.compressedDataUrl} alt="Compressed image" className="max-h-[480px] max-w-full object-contain" />}
        </div>
      </Card>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function ImageCompressPage() {
  const [tab, setTab] = useState<'platform' | 'single'>('platform')

  return (
    <PageContainer>
      <PageHeader
        title="Image optimiser"
        description="Shrink the store's uploaded images and replace them on the server in place, or compress a single file to download."
      />

      <div className="mb-6">
        <Segmented
          label="Optimiser mode"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'platform', label: 'Store images', icon: Database },
            { value: 'single', label: 'Single image', icon: ImageIcon },
          ]}
        />
      </div>

      {/* Both stay mounted so switching tabs does not discard a scan or a run in progress. */}
      <div className={tab === 'platform' ? undefined : 'hidden'}>
        <PlatformCompressor />
      </div>
      <div className={tab === 'single' ? undefined : 'hidden'}>
        <SingleCompressor />
      </div>
    </PageContainer>
  )
}
