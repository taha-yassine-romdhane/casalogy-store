"use client"

import { useState, useRef, useCallback } from 'react'
import {
  Upload, Download, ImageIcon, X, Loader2, ZoomIn,
  Database, CheckSquare, Square, DownloadCloud,
  AlertTriangle, CheckCircle2, ScanSearch, RefreshCw,
  ChevronLeft, ChevronRight, ServerCrash, CloudUpload,
  LayoutGrid, List
} from 'lucide-react'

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

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmt(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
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
  const mime = blob.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const dataUrl = canvas.toDataURL(mime, quality / 100)
  const b64 = dataUrl.split(',')[1]
  return { originalSize: blob.size, compressedSize: Math.round(b64.length * 3 / 4), compressedDataUrl: dataUrl, width, height }
}

function dl(dataUrl: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataUrl; a.download = filename; a.click()
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ item }: { item: BulkItem }) {
  const large = item.image.size > LARGE_KB * 1024
  if (item.status === 'replaced') return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
      <CheckCircle2 className="w-3 h-3" /> Replaced
    </span>
  )
  if (item.status === 'ready') {
    const saving = Math.round((1 - item.result!.compressedSize / item.result!.originalSize) * 100)
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
        <CheckCircle2 className="w-3 h-3" /> -{saving}% ready
      </span>
    )
  }
  if (item.status === 'compressing') return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-full px-2 py-0.5">
      <Loader2 className="w-3 h-3 animate-spin" /> Compressing
    </span>
  )
  if (item.status === 'uploading') return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-100 rounded-full px-2 py-0.5">
      <Loader2 className="w-3 h-3 animate-spin" /> Uploading
    </span>
  )
  if (item.status === 'error') return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-600 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
      <AlertTriangle className="w-3 h-3" /> Error
    </span>
  )
  if (large) return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
      <AlertTriangle className="w-3 h-3" /> Large
    </span>
  )
  return null
}

// ─── Platform Compressor ──────────────────────────────────────────────────────
function PlatformCompressor() {
  const [items, setItems] = useState<BulkItem[]>([])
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

  // ── Scan ──
  const scan = async () => {
    setScanning(true); setScanError(null); setItems([]); setPage(1)
    try {
      const res = await fetch('/api/admin/images')
      if (!res.ok) throw new Error('Failed to fetch images')
      const all: PlatformImage[] = await res.json()
      const imgs = all.filter(i => ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(i.type))
      setItems(imgs.map(img => ({
        image: img,
        selected: img.size > LARGE_KB * 1024,
        status: 'idle',
      })))
    } catch (e: any) { setScanError(e.message || 'Scan failed') }
    finally { setScanning(false) }
  }

  const toggle = (id: string) => setItems(p => p.map(it => it.image.id === id ? { ...it, selected: !it.selected } : it))
  const selectAll = (v: boolean) => setItems(p => p.map(it => ({ ...it, selected: v })))
  const selectLarge = () => setItems(p => p.map(it => ({ ...it, selected: it.image.size > LARGE_KB * 1024 })))

  // ── Bulk compress ──
  const runCompress = async () => {
    const targets = items.filter(it => it.selected && it.status !== 'replaced')
    if (!targets.length) return
    setRunning(true); abortRef.current = false
    setPhase('compress'); setProgress({ done: 0, total: targets.length })
    setItems(p => p.map(it => it.selected && it.status !== 'replaced' ? { ...it, status: 'idle', result: undefined, error: undefined } : it))

    let done = 0
    for (const item of targets) {
      if (abortRef.current) break
      setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'compressing' } : it))
      try {
        const res = await fetch(item.image.url)
        const blob = await res.blob()
        const result = await compressBlob(blob, quality, maxDim)
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'ready', result } : it))
      } catch (e: any) {
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'error', error: e.message || 'Failed' } : it))
      }
      done++; setProgress({ done, total: targets.length })
    }
    setRunning(false)
  }

  // ── Replace on server ──
  const runReplace = async () => {
    const targets = items.filter(it => it.status === 'ready' && it.result)
    if (!targets.length) return
    setRunning(true); abortRef.current = false
    setPhase('upload'); setProgress({ done: 0, total: targets.length })

    let done = 0
    for (const item of targets) {
      if (abortRef.current) break
      setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'uploading' } : it))
      try {
        const res = await fetch('/api/admin/compress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: item.image.filename, dataUrl: item.result!.compressedDataUrl }),
        })
        if (!res.ok) throw new Error((await res.json()).error || 'Upload failed')
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'replaced' } : it))
      } catch (e: any) {
        setItems(p => p.map(it => it.image.id === item.image.id ? { ...it, status: 'error', error: e.message } : it))
      }
      done++; setProgress({ done, total: targets.length })
    }
    setRunning(false)
  }

  // ── Derived ──
  const displayed = showAll ? items : items.filter(it => it.image.size > LARGE_KB * 1024 || it.status !== 'idle' || it.selected)
  const totalPages = Math.max(1, Math.ceil(displayed.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = displayed.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const selected = items.filter(it => it.selected && it.status !== 'replaced')
  const readyItems = items.filter(it => it.status === 'ready')
  const replacedItems = items.filter(it => it.status === 'replaced')
  const largeCount = items.filter(it => it.image.size > LARGE_KB * 1024).length
  const totalSaved = replacedItems.reduce((acc, it) => acc + (it.image.size - (it.result?.compressedSize ?? it.image.size)), 0)

  const progressPct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <div className="space-y-5">
      {/* ── Settings + Scan ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-800 mb-5">Settings</h2>
        <div className="flex flex-wrap items-end gap-6">
          <div className="min-w-[160px]">
            <label className="block text-sm font-medium text-gray-600 mb-2">
              Quality — <span className="font-bold text-gray-900">{quality}%</span>
            </label>
            <input type="range" min={10} max={100} value={quality}
              onChange={e => setQuality(+e.target.value)} className="w-full accent-indigo-600" />
            <div className="flex justify-between text-[11px] text-gray-400 mt-1"><span>Smaller file</span><span>Sharper</span></div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-2">Max dimension (px)</label>
            <input type="number" value={maxDim} min={400} max={6000}
              onChange={e => setMaxDim(+e.target.value)}
              className="w-28 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
          </div>
          <button onClick={scan} disabled={scanning}
            className="flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 disabled:opacity-50 transition-colors ml-auto">
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />}
            {scanning ? 'Scanning…' : 'Scan Images'}
          </button>
        </div>
        {scanError && (
          <div className="mt-4 flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">
            <ServerCrash className="w-4 h-4 flex-shrink-0" /> {scanError}
          </div>
        )}
      </div>

      {/* ── Empty state ── */}
      {!scanning && items.length === 0 && !scanError && (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-20 flex flex-col items-center gap-3 text-gray-400">
          <Database className="w-10 h-10 text-gray-300" />
          <p className="font-medium text-gray-500">Click "Scan Images" to detect unoptimised platform images</p>
          <p className="text-sm">Images &gt; {LARGE_KB} KB are flagged automatically</p>
        </div>
      )}

      {items.length > 0 && (
        <>
          {/* ── Stats row ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total images', value: items.length, color: 'text-gray-900' },
              { label: `Large (>${LARGE_KB} KB)`, value: largeCount, color: 'text-amber-600' },
              { label: 'Compressed & ready', value: readyItems.length, color: 'text-blue-600' },
              { label: 'Replaced on server', value: replacedItems.length, color: 'text-emerald-600' },
            ].map(s => (
              <div key={s.label} className="bg-white rounded-xl border border-gray-100 px-4 py-3">
                <p className="text-xs text-gray-400 mb-1">{s.label}</p>
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* ── Toolbar ── */}
          <div className="bg-white rounded-2xl border border-gray-100 px-4 py-3 flex flex-wrap items-center gap-3">
            <div className="flex gap-2 flex-wrap">
              <button onClick={selectLarge}
                className="text-xs px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-medium hover:bg-amber-100 transition-colors">
                ⚠ Select Large ({largeCount})
              </button>
              <button onClick={() => selectAll(true)}
                className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
                All
              </button>
              <button onClick={() => selectAll(false)}
                className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
                None
              </button>
              <button onClick={() => { setShowAll(v => !v); setPage(1) }}
                className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
                {showAll ? 'Show large only' : 'Show all'}
              </button>
            </div>

            <div className="ml-auto flex items-center gap-2">
              {/* View toggle */}
              <div className="flex border border-gray-200 rounded-lg overflow-hidden">
                <button onClick={() => setView('grid')} className={`p-2 transition-colors ${view === 'grid' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:bg-gray-50'}`}>
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setView('list')} className={`p-2 transition-colors ${view === 'list' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:bg-gray-50'}`}>
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Primary actions */}
              <button onClick={runCompress} disabled={running || selected.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-40 transition-colors">
                {running && phase === 'compress' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ZoomIn className="w-3.5 h-3.5" />}
                Compress ({selected.length})
              </button>

              {readyItems.length > 0 && !running && (
                <button onClick={runReplace}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 transition-colors">
                  <CloudUpload className="w-3.5 h-3.5" />
                  Replace on Server ({readyItems.length})
                </button>
              )}

              {running && (
                <button onClick={() => { abortRef.current = true }}
                  className="flex items-center gap-2 px-3 py-2 border border-gray-200 text-gray-600 text-sm rounded-xl hover:bg-gray-50 transition-colors">
                  <X className="w-3.5 h-3.5" /> Stop
                </button>
              )}
            </div>
          </div>

          {/* ── Progress bar ── */}
          {running && (
            <div className="bg-white rounded-xl border border-gray-100 px-5 py-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium text-gray-700">
                  {phase === 'compress' ? 'Compressing images…' : 'Replacing on server…'}
                </span>
                <span className="font-bold text-gray-900">{progress.done}/{progress.total} — {progressPct}%</span>
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%`, background: phase === 'compress' ? '#6366f1' : '#10b981' }} />
              </div>
            </div>
          )}

          {/* ── Replaced summary ── */}
          {replacedItems.length > 0 && !running && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <p className="text-sm text-emerald-800">
                <span className="font-semibold">{replacedItems.length} images replaced on server.</span>
                {' '}Total disk space saved: <span className="font-semibold">{fmt(totalSaved)}</span>.
                {' '}Changes are live immediately.
              </p>
            </div>
          )}

          {/* ── Image grid/list ── */}
          {view === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {pageItems.map(item => {
                const large = item.image.size > LARGE_KB * 1024
                const isActive = item.status !== 'idle' || item.selected
                return (
                  <div
                    key={item.image.id}
                    onClick={() => item.status !== 'uploading' && item.status !== 'compressing' && item.status !== 'replaced' && toggle(item.image.id)}
                    className={`relative bg-white rounded-2xl border-2 overflow-hidden cursor-pointer transition-all group
                      ${item.selected && item.status !== 'replaced' ? 'border-indigo-400 ring-2 ring-indigo-100' : ''}
                      ${item.status === 'replaced' ? 'border-emerald-400 ring-2 ring-emerald-50' : ''}
                      ${item.status === 'error' ? 'border-red-300' : ''}
                      ${!isActive ? 'border-gray-100 hover:border-gray-300' : ''}
                    `}
                  >
                    {/* Thumbnail */}
                    <div className="aspect-square bg-gray-50 relative overflow-hidden">
                      <img src={item.image.url} alt={item.image.originalName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />

                      {/* Overlay on compressing/uploading */}
                      {(item.status === 'compressing' || item.status === 'uploading') && (
                        <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                        </div>
                      )}

                      {/* Replaced overlay */}
                      {item.status === 'replaced' && (
                        <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                        </div>
                      )}

                      {/* Checkbox */}
                      {item.status !== 'replaced' && (
                        <div className="absolute top-2 left-2">
                          {item.selected
                            ? <CheckSquare className="w-4 h-4 text-indigo-600 drop-shadow" />
                            : <Square className="w-4 h-4 text-white drop-shadow opacity-70 group-hover:opacity-100" />}
                        </div>
                      )}

                      {/* Large badge */}
                      {large && item.status === 'idle' && (
                        <div className="absolute top-2 right-2">
                          <span className="text-[9px] font-bold bg-amber-500 text-white rounded px-1.5 py-0.5">⚠</span>
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="p-2">
                      <p className="text-[11px] font-medium text-gray-700 truncate leading-tight">{item.image.originalName}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className={`text-[10px] font-semibold ${large ? 'text-amber-600' : 'text-gray-400'}`}>
                          {fmt(item.image.size)}
                        </span>
                        {item.result && item.status !== 'idle' && (
                          <span className="text-[10px] text-blue-600 font-semibold">→ {fmt(item.result.compressedSize)}</span>
                        )}
                      </div>
                      <div className="mt-1.5"><StatusBadge item={item} /></div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            /* List view */
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden divide-y divide-gray-50">
              {pageItems.map(item => {
                const large = item.image.size > LARGE_KB * 1024
                const saving = item.result ? Math.round((1 - item.result.compressedSize / item.result.originalSize) * 100) : 0
                return (
                  <div key={item.image.id}
                    className={`flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors ${item.selected && item.status !== 'replaced' ? 'bg-indigo-50/40' : ''}`}
                    onClick={() => item.status !== 'uploading' && item.status !== 'compressing' && item.status !== 'replaced' && toggle(item.image.id)}
                  >
                    <button className="flex-shrink-0" onClick={e => { e.stopPropagation(); toggle(item.image.id) }}>
                      {item.status === 'replaced'
                        ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        : item.selected
                          ? <CheckSquare className="w-4 h-4 text-indigo-600" />
                          : <Square className="w-4 h-4 text-gray-300" />}
                    </button>
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 relative">
                      <img src={item.image.url} alt={item.image.originalName} className="w-full h-full object-cover" loading="lazy" />
                      {(item.status === 'compressing' || item.status === 'uploading') && (
                        <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                          <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{item.image.originalName}</p>
                      <p className="text-xs text-gray-400 truncate">{item.image.usedIn[0] ?? 'Unused'}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className={`text-xs font-semibold ${large ? 'text-amber-600' : 'text-gray-400'}`}>{fmt(item.image.size)}</span>
                      {item.result && <span className="text-xs text-blue-600 font-semibold">→ {fmt(item.result.compressedSize)} (-{saving}%)</span>}
                      <StatusBadge item={item} />
                      {item.result && (item.status === 'ready' || item.status === 'replaced') && (
                        <button onClick={e => { e.stopPropagation(); dl(item.result!.compressedDataUrl, item.image.filename) }}
                          className="p-1.5 rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors" title="Download">
                          <Download className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* ── Pagination ── */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">
                {displayed.length} images · page {safePage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage === 1}
                  className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {/* Page number pills */}
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(n => n === 1 || n === totalPages || Math.abs(n - safePage) <= 2)
                  .reduce<(number | '…')[]>((acc, n, i, arr) => {
                    if (i > 0 && n - (arr[i - 1] as number) > 1) acc.push('…')
                    acc.push(n)
                    return acc
                  }, [])
                  .map((n, i) =>
                    n === '…'
                      ? <span key={`ellipsis-${i}`} className="px-2 text-gray-400 text-sm">…</span>
                      : <button key={n} onClick={() => setPage(n as number)}
                          className={`w-9 h-9 rounded-xl text-sm font-medium transition-colors ${safePage === n ? 'bg-gray-900 text-white' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                          {n}
                        </button>
                  )}
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}
                  className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-colors">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ─── Single Image Compressor ──────────────────────────────────────────────────
function SingleCompressor() {
  const [dragging, setDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<CompressResult | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [quality, setQuality] = useState(80)
  const [maxDim, setMaxDim] = useState(1920)
  const [tab, setTab] = useState<'original' | 'compressed'>('original')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith('image/')) { alert('Please select an image file.'); return }
    if (f.size > 20 * 1024 * 1024) { alert('File must be under 20 MB.'); return }
    setPreviewUrl(URL.createObjectURL(f)); setFile(f); setResult(null)
  }, [])

  const compress = async () => {
    if (!file) return
    setCompressing(true)
    try {
      const blob = new Blob([await file.arrayBuffer()], { type: file.type })
      const r = await compressBlob(blob, quality, maxDim)
      setResult(r); setTab('compressed')
    } catch { alert('Failed to compress image.') }
    finally { setCompressing(false) }
  }

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(null); setFile(null); setResult(null) }
  const savings = result ? Math.round((1 - result.compressedSize / result.originalSize) * 100) : 0
  const ext = file?.type === 'image/png' ? 'png' : 'jpg'
  const outName = file ? file.name.replace(/\.[^.]+$/, '') + '_compressed.' + ext : ''

  return (
    <div className="space-y-6">
      {!file ? (
        <div onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-20 text-center cursor-pointer transition-colors ${dragging ? 'border-indigo-400 bg-indigo-50' : 'border-gray-200 hover:border-gray-300 bg-white'}`}>
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
          <ImageIcon className="w-14 h-14 text-gray-300 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-600 mb-1">Drop an image here or click to browse</p>
          <p className="text-sm text-gray-400">JPG, PNG, WebP — up to 20 MB</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-semibold text-gray-800">Settings</h2>
              <button onClick={reset} className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /> Remove</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-2">Quality — <span className="font-bold text-gray-900">{quality}%</span></label>
                <input type="range" min={10} max={100} value={quality} onChange={e => setQuality(+e.target.value)} className="w-full accent-indigo-600" />
                <div className="flex justify-between text-[11px] text-gray-400 mt-1"><span>Smaller</span><span>Sharper</span></div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-2">Max dimension (px)</label>
                <input type="number" value={maxDim} min={100} max={8000} onChange={e => setMaxDim(+e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={compress} disabled={compressing}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                {compressing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ZoomIn className="w-4 h-4" />}
                {compressing ? 'Compressing…' : 'Compress'}
              </button>
              {result && (
                <button onClick={() => dl(result.compressedDataUrl, outName)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors">
                  <Download className="w-4 h-4" /> Download ({fmt(result.compressedSize)})
                </button>
              )}
            </div>
          </div>

          {result && (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Original', value: fmt(result.originalSize), cls: 'text-gray-900' },
                { label: 'Compressed', value: fmt(result.compressedSize), cls: 'text-indigo-600' },
                { label: 'Saved', value: savings > 0 ? `-${savings}%` : '0%', cls: savings > 0 ? 'text-emerald-600' : 'text-gray-400' },
              ].map(s => (
                <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                  <p className="text-xs text-gray-400 mb-1">{s.label}</p>
                  <p className={`text-xl font-bold ${s.cls}`}>{s.value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            {result && (
              <div className="flex gap-2 mb-4">
                {(['original', 'compressed'] as const).map(v => (
                  <button key={v} onClick={() => setTab(v)}
                    className={`px-4 py-2 text-sm font-medium rounded-xl capitalize transition-colors ${tab === v ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                    {v}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-center bg-gray-50 rounded-xl min-h-[280px] overflow-hidden">
              {tab === 'original' && previewUrl && <img src={previewUrl} alt="Original" className="max-w-full max-h-[480px] object-contain" />}
              {tab === 'compressed' && result && <img src={result.compressedDataUrl} alt="Compressed" className="max-w-full max-h-[480px] object-contain" />}
            </div>
            {result && <p className="text-xs text-gray-400 text-center mt-2">{result.width} × {result.height} px</p>}
          </div>
        </>
      )}
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function ImageCompressPage() {
  const [tab, setTab] = useState<'platform' | 'single'>('platform')

  return (
    <div className="min-h-screen bg-gray-50 p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Image Optimiser</h1>
          <p className="text-gray-500 text-sm">
            Compress images and <span className="font-medium text-gray-700">replace them directly on the server</span> — no manual re-upload needed.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-white border border-gray-200 rounded-2xl mb-8 w-fit shadow-sm">
          {([
            { key: 'platform', label: 'Platform Images', icon: Database },
            { key: 'single',   label: 'Single Image',    icon: ImageIcon  },
          ] as const).map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setTab(key)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${tab === key ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {tab === 'platform' && <PlatformCompressor />}
        {tab === 'single'   && <SingleCompressor />}
      </div>
    </div>
  )
}
