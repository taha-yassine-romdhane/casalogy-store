"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { Eye, EyeOff, ImageIcon, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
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
 * Types and limits (mirror app/api/admin/logos/route.ts)
 * ------------------------------------------------------------------------- */

interface Logo {
  id: string
  name: string
  url: string
  isActive: boolean
  sortOrder: number
  createdAt: string
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml']
const MAX_FILE_BYTES = 5 * 1024 * 1024

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function readError(response: Response, fallback: string) {
  try {
    const data = await response.json()
    return typeof data?.error === 'string' ? `${fallback} (${data.error})` : fallback
  } catch {
    return fallback
  }
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function LogosPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [logos, setLogos] = useState<Logo[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showUpload, setShowUpload] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const fetchLogos = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch('/api/admin/logos')
      if (!res.ok) throw new Error(await readError(res, `The server answered with an error (${res.status}).`))
      const data = await res.json()
      setLogos(Array.isArray(data?.logos) ? data.logos : [])
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Check your connection and try again.'
      if (mode === 'initial') setError(message)
      else toast.error('Could not refresh the logos', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchLogos('initial')
  }, [fetchLogos])

  const stats = useMemo(() => {
    const visible = logos.filter((l) => l.isActive).length
    return { total: logos.length, visible, hidden: logos.length - visible }
  }, [logos])

  const handleToggleActive = async (logo: Logo) => {
    if (busyId) return
    setBusyId(logo.id)
    try {
      const res = await fetch(`/api/admin/logos/${logo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !logo.isActive }),
      })
      if (!res.ok) throw new Error(await readError(res, 'The change was not saved. Try again.'))
      setLogos((prev) => prev.map((l) => (l.id === logo.id ? { ...l, isActive: !l.isActive } : l)))
      toast.success(
        logo.isActive ? 'Logo hidden' : 'Logo visible',
        logo.isActive
          ? `Customers can no longer choose "${logo.name}" when personalising a product.`
          : `Customers can now choose "${logo.name}" when personalising a product.`,
      )
    } catch (err) {
      toast.error(
        logo.isActive ? 'Could not hide the logo' : 'Could not show the logo',
        err instanceof Error ? err.message : undefined,
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (logo: Logo) => {
    const confirmed = await confirm({
      title: `Delete "${logo.name}"?`,
      description:
        'This logo will be removed for good and customers will no longer be able to choose it when personalising a product. This cannot be undone. To take it out of the list for a while, hide it instead.',
      confirmLabel: 'Delete logo',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/logos/${logo.id}`, { method: 'DELETE' })
        if (!res.ok) throw new Error(await readError(res, 'The logo was not deleted. Try again.'))
      },
    })
    if (confirmed) {
      setLogos((prev) => prev.filter((l) => l.id !== logo.id))
      toast.success('Logo deleted', `"${logo.name}" was removed.`)
    }
  }

  const header = (actions?: React.ReactNode) => (
    <PageHeader
      title="Logos"
      description="Logos customers can choose from when they personalise a product."
      actions={actions}
    />
  )

  if (loading) {
    return (
      <PageContainer>
        {header()}
        <LoadingState label="Loading logos…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        {header()}
        <ErrorState title="Could not load the logos" message={error} onRetry={() => fetchLogos('initial')} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      {header(
        <>
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchLogos()}>
            Refresh
          </Button>
          <Button icon={Plus} onClick={() => setShowUpload(true)}>
            Upload logo
          </Button>
        </>,
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Logos" value={stats.total} icon={ImageIcon} color="slate" />
        <StatCard label="Visible to customers" value={stats.visible} icon={Eye} color="emerald" />
        <StatCard
          label="Hidden"
          value={stats.hidden}
          icon={EyeOff}
          color="slate"
          hint={stats.hidden > 0 ? 'Not offered to customers' : undefined}
        />
      </div>

      {logos.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={ImageIcon}
            title="No logos yet"
            description="Customers have no logos to choose from. Upload one and it appears in the personalisation options straight away."
            action={
              <Button icon={Plus} onClick={() => setShowUpload(true)}>
                Upload the first logo
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {logos.map((logo) => {
            const busy = busyId === logo.id
            return (
              <li key={logo.id} className="min-w-0">
                <Card padded={false} className="flex h-full flex-col overflow-hidden">
                  <div className={cn('aspect-square bg-stone p-4', !logo.isActive && 'opacity-50')}>
                    <div className="relative h-full w-full">
                      <Image
                        src={logo.url}
                        alt={logo.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
                        className="object-contain"
                      />
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 border-t border-line p-3">
                    <p className="truncate text-sm font-medium text-ink" title={logo.name}>
                      {logo.name}
                    </p>
                    <div>{logo.isActive ? <Badge tone="green">Visible</Badge> : <Badge tone="amber">Hidden</Badge>}</div>
                    <div className="mt-auto flex flex-wrap gap-1 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={logo.isActive ? EyeOff : Eye}
                        loading={busy}
                        disabled={busyId !== null && !busy}
                        onClick={() => handleToggleActive(logo)}
                        title={logo.isActive ? 'Hide from customers' : 'Show to customers'}
                        className="flex-1"
                      >
                        {logo.isActive ? 'Hide' : 'Show'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        disabled={busy}
                        onClick={() => handleDelete(logo)}
                        aria-label={`Delete ${logo.name}`}
                        title="Delete logo"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      />
                    </div>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {showUpload && (
        <UploadLogoModal
          onClose={() => setShowUpload(false)}
          onUploaded={(logo) => {
            setLogos((prev) => [...prev, logo])
            setShowUpload(false)
          }}
        />
      )}
    </PageContainer>
  )
}

/* ---------------------------------------------------------------------------
 * Upload modal
 * ------------------------------------------------------------------------- */

function UploadLogoModal({ onClose, onUploaded }: { onClose: () => void; onUploaded: (logo: Logo) => void }) {
  const toast = useToast()

  const [logoName, setLogoName] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [errors, setErrors] = useState<{ name?: string; file?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const uploadingRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const checkFile = (file: File): string | undefined => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `"${file.name}" is not a supported image. Choose a PNG, JPG, GIF, WebP or SVG file.`
    }
    if (file.size > MAX_FILE_BYTES) {
      return `"${file.name}" is ${formatSize(file.size)}. The limit is 5 MB, so choose a smaller file.`
    }
    return undefined
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const problem = checkFile(file)
    if (problem) {
      setErrors((prev) => ({ ...prev, file: problem }))
      return
    }
    setErrors((prev) => ({ ...prev, file: undefined }))
    setSelectedFile(file)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const clearFile = () => {
    setSelectedFile(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (uploadingRef.current) return

    const nextErrors: { name?: string; file?: string } = {}
    if (!logoName.trim()) nextErrors.name = 'Enter a name. Customers see it next to the logo.'
    if (!selectedFile) nextErrors.file = 'Choose the logo image to upload.'
    setErrors(nextErrors)
    if (!selectedFile || nextErrors.name || nextErrors.file) return

    uploadingRef.current = true
    setUploading(true)
    setSubmitError(null)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('name', logoName.trim())

      const res = await fetch('/api/admin/logos', { method: 'POST', body: formData })
      const data = await res.json().catch(() => null)

      if (!res.ok || !data?.logo) {
        throw new Error(
          typeof data?.error === 'string' && res.status < 500
            ? data.error
            : 'The logo was not uploaded because of a server error. Try again in a moment.',
        )
      }

      toast.success('Logo uploaded', `"${data.logo.name}" is now visible to customers.`)
      onUploaded(data.logo)
    } catch (err) {
      const message =
        err instanceof Error && err.name !== 'TypeError'
          ? err.message
          : 'The logo was not uploaded. Check your connection and try again.'
      setSubmitError(message)
      toast.error('Could not upload the logo', message)
    } finally {
      uploadingRef.current = false
      setUploading(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={uploading}
      size="sm"
      title="Upload a logo"
      description="The logo is visible to customers as soon as it is uploaded. You can hide it afterwards."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={uploading}>
            Cancel
          </Button>
          <Button type="submit" form="logo-upload-form" icon={Upload} loading={uploading}>
            Upload logo
          </Button>
        </>
      }
    >
      <form id="logo-upload-form" onSubmit={handleUpload} className="space-y-5" noValidate>
        <Field label="Logo name" htmlFor="logo-name" required error={errors.name}>
          <input
            id="logo-name"
            type="text"
            value={logoName}
            onChange={(e) => {
              setLogoName(e.target.value)
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }))
            }}
            placeholder="e.g. Casalogy logo, Hospital logo"
            className={inputClassName}
            disabled={uploading}
            aria-invalid={Boolean(errors.name)}
          />
        </Field>

        <Field
          label="Logo image"
          htmlFor="logo-file"
          required
          error={errors.file}
          hint={
            selectedFile
              ? `${selectedFile.name} · ${formatSize(selectedFile.size)}`
              : 'PNG, JPG, GIF, WebP or SVG, up to 5 MB. A transparent background looks best.'
          }
        >
          <input
            id="logo-file"
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_TYPES.join(',')}
            onChange={handleFileChange}
            className="sr-only"
            disabled={uploading}
          />
          {previewUrl ? (
            <div className="rounded-lg border border-line bg-stone p-4">
              <div className="relative mx-auto h-32 w-32">
                <Image src={previewUrl} alt="Selected logo preview" fill sizes="128px" className="object-contain" />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className={cn(
                'flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed bg-white px-4 py-8 text-sm text-muted transition-colors hover:border-pine hover:bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-pine',
                errors.file ? 'border-red-300' : 'border-field',
              )}
            >
              <ImageIcon className="h-8 w-8 text-subtle" />
              Choose an image
            </button>
          )}
          {previewUrl && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon={Upload} disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                Choose a different image
              </Button>
              <Button variant="ghost" size="sm" icon={X} disabled={uploading} onClick={clearFile}>
                Remove
              </Button>
            </div>
          )}
        </Field>

        {submitError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}
