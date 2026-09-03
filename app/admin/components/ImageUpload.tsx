"use client"

import { useRef, useState, type DragEvent } from 'react'
import { AlertCircle, Image as ImageIcon, Loader2, RefreshCw, Upload, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ImageUploadProps {
  value?: string
  onChange: (url: string) => void
  onRemove?: () => void
  className?: string
  placeholder?: string
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB, matches /api/admin/upload

/**
 * Single-image uploader used across admin forms.
 * Uploads to POST /api/admin/upload (multipart, field "file") and calls `onChange(url)`.
 */
export default function ImageUpload({
  value,
  onChange,
  onRemove,
  className = '',
  placeholder = 'Drop image here or click to browse',
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)

  const openPicker = () => {
    if (!uploading) fileInputRef.current?.click()
  }

  const handleDragEnter = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
    dragDepth.current++
    setDragOver(true)
  }

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
    dragDepth.current--
    if (dragDepth.current <= 0) {
      dragDepth.current = 0
      setDragOver(false)
    }
  }

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
  }

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault()
    dragDepth.current = 0
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    // Allow re-selecting the same file after an error/removal
    e.target.value = ''
  }

  const handleFile = async (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Invalid file type. Only JPEG, PNG, GIF and WebP images are allowed.')
      return
    }
    if (file.size > MAX_SIZE) {
      setError(`File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum size is 5 MB.`)
      return
    }

    setError('')
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch('/api/admin/upload', { method: 'POST', body: formData })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result?.url) {
        throw new Error(result?.error || `Upload failed (${response.status})`)
      }
      onChange(result.url as string)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleRemove = () => {
    onChange('')
    onRemove?.()
    setError('')
  }

  const input = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/gif,image/webp"
      onChange={handleFileChange}
      className="hidden"
      tabIndex={-1}
    />
  )

  if (value) {
    return (
      <div className={cn('group', className)}>
        {input}
        <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Uploaded image" className="h-full w-full object-cover" />
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 className="h-6 w-6 animate-spin text-slate-600" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-2 bg-gradient-to-t from-slate-900/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={openPicker}
              disabled={uploading}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/95 px-3 text-xs font-medium text-slate-800 shadow-sm hover:bg-white disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Replace
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={uploading}
              aria-label="Remove image"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-medium text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>
        </div>
        {error && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-red-600">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className={className}>
      {input}
      <button
        type="button"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={openPicker}
        disabled={uploading}
        aria-busy={uploading}
        className={cn(
          'flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
          dragOver ? 'border-slate-900 bg-slate-100' : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50',
          uploading && 'cursor-wait opacity-70',
          error && 'border-red-300',
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="mb-2 h-7 w-7 animate-spin text-slate-500" />
            <p className="text-sm font-medium text-slate-700">Uploading image…</p>
          </>
        ) : (
          <>
            <div className={cn('mb-3 flex h-12 w-12 items-center justify-center rounded-full', dragOver ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-400')}>
              {dragOver ? <Upload className="h-6 w-6" /> : <ImageIcon className="h-6 w-6" />}
            </div>
            <p className="text-sm font-medium text-slate-800">{dragOver ? 'Drop image to upload' : placeholder}</p>
            <p className="mt-1 text-xs text-slate-500">JPEG, PNG, GIF or WebP · up to 5 MB</p>
          </>
        )}
      </button>

      {error && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
