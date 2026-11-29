"use client"

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Facebook,
  Heart,
  Image as ImageIcon,
  Info,
  Instagram,
  LayoutGrid,
  Mail,
  MessageCircle,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Play,
  Plus,
  Save,
  Shield,
  Sparkles,
  Star,
  Stethoscope,
  ThumbsUp,
  Trash2,
  Truck,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Modal,
  PageContainer,
  PageHeader,
  inputClassName,
  labelClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import FeaturedCategories from '../components/FeaturedCategories'
import FeaturedProducts from '../components/FeaturedProducts'

/* ---------------------------------------------------------------------------
 * Shared helpers
 * ------------------------------------------------------------------------- */

type SectionId = 'hero' | 'categories' | 'products' | 'testimonials' | 'newsletter' | 'about'

const SECTIONS: { id: SectionId; label: string; description: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'hero', label: 'Hero', description: 'Main banner', icon: Sparkles },
  { id: 'categories', label: 'Featured categories', description: 'Category tiles', icon: LayoutGrid },
  { id: 'products', label: 'Featured products', description: 'Not on the home page', icon: Package },
  { id: 'testimonials', label: 'Testimonials', description: 'Not on the home page', icon: MessageCircle },
  { id: 'newsletter', label: 'Newsletter', description: 'Not on the home page', icon: Mail },
  { id: 'about', label: 'About', description: 'Not on the home page', icon: Info },
]

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json()
    return body?.error || body?.message || fallback
  } catch {
    return fallback
  }
}

async function postJson<T>(url: string, method: 'POST' | 'PUT', body: unknown, fallback: string): Promise<T> {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new Error(await readError(res, fallback))
  return res.json()
}

async function uploadFile(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch('/api/admin/upload', { method: 'POST', body: formData })
  if (!res.ok) throw new Error(await readError(res, 'Upload failed'))
  const data = await res.json()
  if (!data?.url) throw new Error('Upload did not return a file URL')
  return data.url as string
}

/** Load-once state for a singleton section: keeps the saved copy and an editable copy, derives `dirty`. */
function useSectionData<T>(load: () => Promise<T>) {
  const [saved, setSaved] = useState<T | null>(null)
  const [form, setForm] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setError(null)
    try {
      const data = await load()
      setSaved(data)
      setForm(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [load])

  useEffect(() => {
    reload()
  }, [reload])

  const dirty = saved !== null && form !== null && JSON.stringify(saved) !== JSON.stringify(form)
  const commit = useCallback((data: T) => {
    setSaved(data)
    setForm(data)
  }, [])
  const discard = useCallback(() => setForm(saved), [saved])

  return { saved, form, setForm, loading, error, reload, dirty, commit, discard }
}

function SaveActions({ dirty, saving, onSave, onDiscard }: { dirty: boolean; saving: boolean; onSave: () => void; onDiscard: () => void }) {
  return (
    <>
      {dirty && <Badge tone="amber">Unsaved changes</Badge>}
      {dirty && (
        <Button variant="ghost" onClick={onDiscard} disabled={saving}>
          Discard
        </Button>
      )}
      <Button icon={Save} loading={saving} disabled={!dirty} onClick={onSave}>
        Save
      </Button>
    </>
  )
}

function StorefrontNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
      <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <p>{children}</p>
    </div>
  )
}

function OrderButtons({ index, count, disabled, onMove }: { index: number; count: number; disabled?: boolean; onMove: (dir: -1 | 1) => void }) {
  const cls = 'rounded p-1 text-subtle hover:bg-mist hover:text-ink disabled:cursor-not-allowed disabled:opacity-30'
  return (
    <div className="flex flex-col">
      <button type="button" aria-label="Move up" className={cls} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
        <ArrowUp className="h-4 w-4" />
      </button>
      <button type="button" aria-label="Move down" className={cls} disabled={disabled || index === count - 1} onClick={() => onMove(1)}>
        <ArrowDown className="h-4 w-4" />
      </button>
    </div>
  )
}

/* ---------------------------------------------------------------------------
 * Hero
 * ------------------------------------------------------------------------- */

interface HeroForm {
  id?: string
  title: string
  subtitle: string
  buttonText: string
  buttonLink: string
  mediaType: 'image' | 'video'
  images: string[]
  videoUrl: string
}

const HERO_MAX_IMAGES = 5

// API shape: mediaType, mediaUrl (single image or video), mediaUrls (Json array of image URLs).
function normalizeHero(raw: Record<string, unknown>): HeroForm {
  const mediaType: HeroForm['mediaType'] = raw.mediaType === 'video' ? 'video' : 'image'
  const mediaUrl = typeof raw.mediaUrl === 'string' ? raw.mediaUrl : ''
  const mediaUrls = Array.isArray(raw.mediaUrls) ? raw.mediaUrls.filter((u): u is string => typeof u === 'string' && u.length > 0) : []
  return {
    id: typeof raw.id === 'string' ? raw.id : undefined,
    title: typeof raw.title === 'string' ? raw.title : '',
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
    buttonText: typeof raw.buttonText === 'string' ? raw.buttonText : '',
    buttonLink: typeof raw.buttonLink === 'string' ? raw.buttonLink : '',
    mediaType,
    images: mediaType === 'image' ? (mediaUrls.length ? mediaUrls : mediaUrl ? [mediaUrl] : []) : mediaUrls,
    videoUrl: mediaType === 'video' ? mediaUrl : '',
  }
}

function heroPayload(form: HeroForm) {
  const isImage = form.mediaType === 'image'
  return {
    title: form.title.trim(),
    subtitle: form.subtitle.trim() || null,
    buttonText: form.buttonText.trim(),
    buttonLink: form.buttonLink.trim(),
    mediaType: form.mediaType,
    mediaUrl: isImage ? form.images[0] ?? null : form.videoUrl.trim() || null,
    mediaUrls: isImage && form.images.length > 0 ? form.images : null,
    isActive: true,
  }
}

async function loadHero(): Promise<HeroForm> {
  const res = await fetch('/api/admin/homepage/hero')
  if (!res.ok) throw new Error(await readError(res, 'Failed to load hero section'))
  const hero = normalizeHero(await res.json())
  // Nothing saved yet: the route answers with placeholder copy whose image file does not exist.
  // Drop that media so a first save cannot put a broken image on the home page.
  return hero.id ? hero : { ...hero, images: [], videoUrl: '' }
}

function HeroMediaUploader({
  form,
  onChange,
  disabled,
}: {
  form: HeroForm
  onChange: (patch: Partial<HeroForm>) => void
  disabled?: boolean
}) {
  const toast = useToast()
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const isVideo = form.mediaType === 'video'

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList)
    if (files.length === 0) return
    setUploading(true)
    try {
      if (isVideo) {
        const file = files[0]
        if (!file.type.startsWith('video/')) throw new Error('Please choose a video file (MP4 or WebM).')
        if (file.size > 50 * 1024 * 1024) throw new Error('Video must be smaller than 50MB.')
        const url = await uploadFile(file)
        onChange({ videoUrl: url })
        toast.success('Video uploaded')
      } else {
        const room = HERO_MAX_IMAGES - form.images.length
        if (room <= 0) throw new Error(`You can add up to ${HERO_MAX_IMAGES} images.`)
        const accepted = files.slice(0, room)
        if (files.length > room) toast.warning(`Only ${room} more image${room === 1 ? '' : 's'} can be added`, `Maximum is ${HERO_MAX_IMAGES}.`)
        for (const file of accepted) {
          if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" is not an image.`)
          if (file.size > 5 * 1024 * 1024) throw new Error(`"${file.name}" is larger than 5MB.`)
        }
        const uploaded: string[] = []
        try {
          for (const file of accepted) uploaded.push(await uploadFile(file))
        } finally {
          // Keep the files that did upload even if a later one failed
          if (uploaded.length > 0) onChange({ images: [...form.images, ...uploaded] })
        }
        toast.success(uploaded.length === 1 ? 'Image uploaded' : `${uploaded.length} images uploaded`)
      }
    } catch (error) {
      toast.error('Upload failed', (error as Error).message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const moveImage = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= form.images.length) return
    const next = [...form.images]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange({ images: next })
  }

  const canAdd = isVideo ? !form.videoUrl : form.images.length < HERO_MAX_IMAGES

  return (
    <div className="space-y-3">
      {!isVideo && form.images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {form.images.map((url, index) => (
            <div key={`${url}-${index}`} className="group relative overflow-hidden rounded-lg border border-line bg-mist">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Hero image ${index + 1}`} className="aspect-video w-full object-cover" />
              <span className="absolute left-2 top-2 rounded bg-ink/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
                {index === 0 ? 'Shown on home page' : 'Not shown'}
              </span>
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-ink/70 to-transparent p-1.5">
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Move earlier"
                    disabled={disabled || uploading || index === 0}
                    onClick={() => moveImage(index, -1)}
                    className="rounded bg-white/90 p-1 text-ink hover:bg-white disabled:opacity-40"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move later"
                    disabled={disabled || uploading || index === form.images.length - 1}
                    onClick={() => moveImage(index, 1)}
                    className="rounded bg-white/90 p-1 text-ink hover:bg-white disabled:opacity-40"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Remove image"
                  disabled={disabled || uploading}
                  onClick={() => onChange({ images: form.images.filter((_, i) => i !== index) })}
                  className="rounded bg-red-600 p-1 text-white hover:bg-red-700 disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isVideo && form.videoUrl && (
        <div className="relative overflow-hidden rounded-lg border border-line bg-ink">
          <video src={form.videoUrl} controls className="aspect-video w-full" />
          <button
            type="button"
            aria-label="Remove video"
            disabled={disabled}
            onClick={() => onChange({ videoUrl: '' })}
            className="absolute right-2 top-2 rounded-full bg-red-600 p-1.5 text-white hover:bg-red-700 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {canAdd && (
        <div
          role="button"
          tabIndex={0}
          aria-label={isVideo ? 'Upload a video' : 'Upload images'}
          onClick={() => !uploading && !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !uploading && !disabled) {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            if (!uploading && !disabled) handleFiles(e.dataTransfer.files)
          }}
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors',
            dragOver ? 'border-ink bg-[#f6f7f4]' : 'border-field hover:border-field hover:bg-[#f6f7f4]',
            (uploading || disabled) && 'pointer-events-none opacity-60',
          )}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={isVideo ? 'video/mp4,video/webm,video/quicktime' : 'image/*'}
            multiple={!isVideo}
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />
          {uploading ? (
            <LoadingState label={isVideo ? 'Uploading video…' : 'Uploading images…'} className="min-h-0 gap-2" />
          ) : (
            <>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-mist text-muted">
                {isVideo ? <Video className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
              </div>
              <p className="text-sm font-medium text-ink">
                {isVideo ? 'Drop a video here or click to browse' : `Drop images here or click to browse (${form.images.length}/${HERO_MAX_IMAGES})`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {isVideo ? 'MP4 or WebM, up to 50MB' : 'JPEG, PNG, GIF or WebP, up to 5MB each. The home page shows the first image only (no slideshow).'}
              </p>
            </>
          )}
        </div>
      )}

      {isVideo && (
        <Field label="Or paste a video URL" htmlFor="hero-video-url" hint="Direct link to an MP4/WebM file.">
          <input
            id="hero-video-url"
            type="url"
            className={inputClassName}
            value={form.videoUrl}
            disabled={disabled}
            placeholder="https://…/hero.mp4"
            onChange={(e) => onChange({ videoUrl: e.target.value })}
          />
        </Field>
      )}
    </div>
  )
}

function HeroEditor({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const toast = useToast()
  const { form, setForm, loading, error, reload, dirty, commit, discard } = useSectionData(loadHero)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof HeroForm, string>>>({})

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const update = (patch: Partial<HeroForm>) => {
    if (!form) return
    setForm({ ...form, ...patch })
    const cleared = { ...errors }
    for (const key of Object.keys(patch) as (keyof HeroForm)[]) delete cleared[key]
    setErrors(cleared)
  }

  const handleSave = async () => {
    if (!form) return
    const next: typeof errors = {}
    if (!form.title.trim()) next.title = 'Title is required.'
    if (!form.buttonText.trim()) next.buttonText = 'Button text is required.'
    if (!form.buttonLink.trim()) next.buttonLink = 'Button link is required.'
    if (form.mediaType === 'video' && !form.videoUrl.trim()) next.videoUrl = 'Upload a video or paste a video URL.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      const url = form.id ? `/api/admin/homepage/hero?id=${form.id}` : '/api/admin/homepage/hero'
      const saved = await postJson<Record<string, unknown>>(url, form.id ? 'PUT' : 'POST', heroPayload(form), 'Failed to save hero section')
      commit(normalizeHero(saved))
      toast.success('Hero section saved')
    } catch (e) {
      toast.error('Could not save hero section', (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader
        title="Hero banner"
        description="The first thing visitors see. Use a strong headline and a clear call to action."
        actions={!loading && !error && <SaveActions dirty={dirty} saving={saving} onSave={handleSave} onDiscard={discard} />}
      />
      {loading ? (
        <LoadingState label="Loading hero section…" className="min-h-[200px]" />
      ) : error || !form ? (
        <ErrorState title="Could not load hero section" message={error ?? undefined} onRetry={reload} className="min-h-[200px]" />
      ) : (
        <div className="space-y-5">
          {!form.id && (
            <StorefrontNote>
              No hero has been saved yet, so the home page is showing its built-in text and photo. The text below is only a starting point
              and goes live when you save.
            </StorefrontNote>
          )}
          <Field label="Title" htmlFor="hero-title" required error={errors.title}>
            <input
              id="hero-title"
              type="text"
              className={inputClassName}
              value={form.title}
              disabled={saving}
              placeholder="Premium medical wear for healthcare professionals"
              onChange={(e) => update({ title: e.target.value })}
            />
          </Field>
          <Field label="Subtitle" htmlFor="hero-subtitle" hint="If left empty, the home page shows its built-in subtitle instead of no subtitle.">
            <textarea
              id="hero-subtitle"
              rows={2}
              className={inputClassName}
              value={form.subtitle}
              disabled={saving}
              placeholder="One or two sentences shown under the title"
              onChange={(e) => update({ subtitle: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Button text" htmlFor="hero-button-text" required error={errors.buttonText}>
              <input
                id="hero-button-text"
                type="text"
                className={inputClassName}
                value={form.buttonText}
                disabled={saving}
                placeholder="Shop now"
                onChange={(e) => update({ buttonText: e.target.value })}
              />
            </Field>
            <Field label="Button link" htmlFor="hero-button-link" required error={errors.buttonLink} hint="Relative path (e.g. /products) or full URL.">
              <input
                id="hero-button-link"
                type="text"
                className={inputClassName}
                value={form.buttonLink}
                disabled={saving}
                placeholder="/products"
                onChange={(e) => update({ buttonLink: e.target.value })}
              />
            </Field>
          </div>

          <p className="text-xs text-muted">
            The second hero button (&ldquo;Find your size&rdquo;) and the small line above the title are fixed in the design and cannot be
            edited here.
          </p>

          <div>
            <span className={labelClassName}>Background media</span>
            <div className="inline-flex rounded-lg border border-field bg-white p-0.5" role="radiogroup" aria-label="Media type">
              {(['image', 'video'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={form.mediaType === type}
                  disabled={saving}
                  onClick={() => update({ mediaType: type })}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    form.mediaType === type ? 'bg-ink text-white' : 'text-muted hover:bg-mist',
                  )}
                >
                  {type === 'image' ? <ImageIcon className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                  {type === 'image' ? 'Images' : 'Video'}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">
              Recommended 1920×1080px. Switching type keeps the other media until you save. Only the first image is shown on the home page;
              extra images are saved but not displayed. With no media, the home page uses its built-in photo.
            </p>
          </div>

          <div>
            <HeroMediaUploader form={form} onChange={update} disabled={saving} />
            {errors.videoUrl && <p className="mt-1 text-xs text-red-600">{errors.videoUrl}</p>}
          </div>
        </div>
      )}
    </Card>
  )
}

/* ---------------------------------------------------------------------------
 * Newsletter
 * ------------------------------------------------------------------------- */

interface NewsletterForm {
  id?: string
  title: string
  description: string
  placeholder: string
  buttonText: string
}

function normalizeNewsletter(raw: Record<string, unknown>): NewsletterForm {
  return {
    id: typeof raw.id === 'string' ? raw.id : undefined,
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    placeholder: typeof raw.placeholder === 'string' ? raw.placeholder : 'Enter your email',
    buttonText: typeof raw.buttonText === 'string' ? raw.buttonText : 'Subscribe',
  }
}

async function loadNewsletter(): Promise<NewsletterForm> {
  const res = await fetch('/api/admin/homepage/newsletter')
  if (!res.ok) throw new Error(await readError(res, 'Failed to load newsletter section'))
  return normalizeNewsletter(await res.json())
}

function NewsletterEditor({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const toast = useToast()
  const { form, setForm, loading, error, reload, dirty, commit, discard } = useSectionData(loadNewsletter)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof NewsletterForm, string>>>({})

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const update = (patch: Partial<NewsletterForm>) => {
    if (!form) return
    setForm({ ...form, ...patch })
    const cleared = { ...errors }
    for (const key of Object.keys(patch) as (keyof NewsletterForm)[]) delete cleared[key]
    setErrors(cleared)
  }

  const handleSave = async () => {
    if (!form) return
    const next: typeof errors = {}
    if (!form.title.trim()) next.title = 'Title is required.'
    if (!form.placeholder.trim()) next.placeholder = 'Placeholder is required.'
    if (!form.buttonText.trim()) next.buttonText = 'Button text is required.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      const url = form.id ? `/api/admin/homepage/newsletter?id=${form.id}` : '/api/admin/homepage/newsletter'
      const saved = await postJson<Record<string, unknown>>(
        url,
        form.id ? 'PUT' : 'POST',
        {
          title: form.title.trim(),
          description: form.description.trim() || null,
          placeholder: form.placeholder.trim(),
          buttonText: form.buttonText.trim(),
          isActive: true,
        },
        'Failed to save newsletter section',
      )
      commit(normalizeNewsletter(saved))
      toast.success('Newsletter section saved')
    } catch (e) {
      toast.error('Could not save newsletter section', (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader
        title="Newsletter signup"
        description="Copy for the email subscription block."
        actions={!loading && !error && <SaveActions dirty={dirty} saving={saving} onSave={handleSave} onDiscard={discard} />}
      />
      {loading ? (
        <LoadingState label="Loading newsletter section…" className="min-h-[200px]" />
      ) : error || !form ? (
        <ErrorState title="Could not load newsletter section" message={error ?? undefined} onRetry={reload} className="min-h-[200px]" />
      ) : (
        <div className="space-y-5">
          <Field label="Title" htmlFor="nl-title" required error={errors.title}>
            <input id="nl-title" type="text" className={inputClassName} value={form.title} disabled={saving} placeholder="Stay updated" onChange={(e) => update({ title: e.target.value })} />
          </Field>
          <Field label="Description" htmlFor="nl-description">
            <textarea
              id="nl-description"
              rows={2}
              className={inputClassName}
              value={form.description}
              disabled={saving}
              placeholder="Get exclusive offers and updates on new arrivals"
              onChange={(e) => update({ description: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email placeholder" htmlFor="nl-placeholder" required error={errors.placeholder}>
              <input id="nl-placeholder" type="text" className={inputClassName} value={form.placeholder} disabled={saving} onChange={(e) => update({ placeholder: e.target.value })} />
            </Field>
            <Field label="Button text" htmlFor="nl-button" required error={errors.buttonText}>
              <input id="nl-button" type="text" className={inputClassName} value={form.buttonText} disabled={saving} onChange={(e) => update({ buttonText: e.target.value })} />
            </Field>
          </div>
        </div>
      )}
    </Card>
  )
}

/* ---------------------------------------------------------------------------
 * About
 * ------------------------------------------------------------------------- */

const ABOUT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Shield,
  Heart,
  Award,
  Truck,
  Star,
  Sparkles,
  CheckCircle2,
  Clock,
  Users,
  ThumbsUp,
  Package,
  Stethoscope,
}
const ABOUT_ICON_NAMES = Object.keys(ABOUT_ICONS)
const ABOUT_MAX_FEATURES = 6

interface AboutFeatureForm {
  key: string
  icon: string
  title: string
  description: string
}

interface AboutForm {
  id?: string
  title: string
  description: string
  features: AboutFeatureForm[]
}

let featureKeySeq = 0
const nextFeatureKey = () => `f${++featureKeySeq}`

function normalizeAbout(raw: Record<string, unknown>): AboutForm {
  const features = Array.isArray(raw.features) ? raw.features : []
  return {
    id: typeof raw.id === 'string' ? raw.id : undefined,
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    features: features.map((f) => {
      const feature = (f ?? {}) as Record<string, unknown>
      return {
        key: typeof feature.id === 'string' ? feature.id : nextFeatureKey(),
        icon: typeof feature.icon === 'string' && feature.icon in ABOUT_ICONS ? feature.icon : ABOUT_ICON_NAMES[0],
        title: typeof feature.title === 'string' ? feature.title : '',
        description: typeof feature.description === 'string' ? feature.description : '',
      }
    }),
  }
}

async function loadAbout(): Promise<AboutForm> {
  const res = await fetch('/api/admin/homepage/about')
  if (!res.ok) throw new Error(await readError(res, 'Failed to load about section'))
  return normalizeAbout(await res.json())
}

function AboutEditor({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const toast = useToast()
  const { form, setForm, loading, error, reload, dirty, commit, discard } = useSectionData(loadAbout)
  const [saving, setSaving] = useState(false)
  const [titleError, setTitleError] = useState<string | null>(null)
  const [featureErrors, setFeatureErrors] = useState<Record<string, string>>({})

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const updateFeature = (key: string, patch: Partial<AboutFeatureForm>) => {
    if (!form) return
    setForm({ ...form, features: form.features.map((f) => (f.key === key ? { ...f, ...patch } : f)) })
    if (featureErrors[key]) {
      const next = { ...featureErrors }
      delete next[key]
      setFeatureErrors(next)
    }
  }

  const moveFeature = (index: number, dir: -1 | 1) => {
    if (!form) return
    const target = index + dir
    if (target < 0 || target >= form.features.length) return
    const next = [...form.features]
    ;[next[index], next[target]] = [next[target], next[index]]
    setForm({ ...form, features: next })
  }

  const handleSave = async () => {
    if (!form) return
    const nextTitleError = form.title.trim() ? null : 'Title is required.'
    const nextFeatureErrors: Record<string, string> = {}
    for (const f of form.features) {
      if (!f.title.trim()) nextFeatureErrors[f.key] = 'Feature title is required.'
      else if (!f.description.trim()) nextFeatureErrors[f.key] = 'Feature description is required.'
    }
    setTitleError(nextTitleError)
    setFeatureErrors(nextFeatureErrors)
    if (nextTitleError || Object.keys(nextFeatureErrors).length > 0) return

    setSaving(true)
    try {
      const url = form.id ? `/api/admin/homepage/about?id=${form.id}` : '/api/admin/homepage/about'
      const saved = await postJson<Record<string, unknown>>(
        url,
        form.id ? 'PUT' : 'POST',
        {
          title: form.title.trim(),
          description: form.description.trim() || null,
          features: form.features.map((f) => ({ icon: f.icon, title: f.title.trim(), description: f.description.trim() })),
          isActive: true,
        },
        'Failed to save about section',
      )
      commit(normalizeAbout(saved))
      toast.success('About section saved')
    } catch (e) {
      toast.error('Could not save about section', (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader
        title="About / why choose us"
        description="A short pitch plus a list of key benefits with icons."
        actions={!loading && !error && <SaveActions dirty={dirty} saving={saving} onSave={handleSave} onDiscard={discard} />}
      />
      {loading ? (
        <LoadingState label="Loading about section…" className="min-h-[200px]" />
      ) : error || !form ? (
        <ErrorState title="Could not load about section" message={error ?? undefined} onRetry={reload} className="min-h-[200px]" />
      ) : (
        <div className="space-y-5">
          <Field label="Title" htmlFor="about-title" required error={titleError ?? undefined}>
            <input
              id="about-title"
              type="text"
              className={inputClassName}
              value={form.title}
              disabled={saving}
              placeholder="Why choose our medical wear?"
              onChange={(e) => {
                setForm({ ...form, title: e.target.value })
                setTitleError(null)
              }}
            />
          </Field>
          <Field label="Description" htmlFor="about-description">
            <textarea
              id="about-description"
              rows={2}
              className={inputClassName}
              value={form.description}
              disabled={saving}
              placeholder="Designed with healthcare professionals in mind"
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className={cn(labelClassName, 'mb-0')}>
                Features <span className="font-normal text-subtle">({form.features.length}/{ABOUT_MAX_FEATURES})</span>
              </span>
              <Button
                variant="secondary"
                size="sm"
                icon={Plus}
                disabled={saving || form.features.length >= ABOUT_MAX_FEATURES}
                onClick={() =>
                  setForm({
                    ...form,
                    features: [...form.features, { key: nextFeatureKey(), icon: ABOUT_ICON_NAMES[0], title: '', description: '' }],
                  })
                }
              >
                Add feature
              </Button>
            </div>
            {form.features.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line">
                <EmptyState icon={CheckCircle2} title="No features yet" description="Add a few short benefits, e.g. premium fabrics or fast delivery." className="py-8" />
              </div>
            ) : (
              <ul className="space-y-3">
                {form.features.map((feature, index) => {
                  const Icon = ABOUT_ICONS[feature.icon] ?? Shield
                  const err = featureErrors[feature.key]
                  return (
                    <li key={feature.key} className={cn('flex gap-3 rounded-lg border p-3', err ? 'border-red-300' : 'border-line')}>
                      <OrderButtons index={index} count={form.features.length} disabled={saving} onMove={(dir) => moveFeature(index, dir)} />
                      <div className="flex-1 space-y-3">
                        <div className="grid gap-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
                          <div>
                            <label htmlFor={`feat-icon-${feature.key}`} className={labelClassName}>
                              Icon
                            </label>
                            <div className="flex items-center gap-2">
                              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-mist text-ink">
                                <Icon className="h-4 w-4" />
                              </span>
                              <select
                                id={`feat-icon-${feature.key}`}
                                className={inputClassName}
                                value={feature.icon}
                                disabled={saving}
                                onChange={(e) => updateFeature(feature.key, { icon: e.target.value })}
                              >
                                {ABOUT_ICON_NAMES.map((name) => (
                                  <option key={name} value={name}>
                                    {name.replace(/([a-z])([A-Z0-9])/g, '$1 $2')}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <Field label="Title" htmlFor={`feat-title-${feature.key}`} required>
                            <input
                              id={`feat-title-${feature.key}`}
                              type="text"
                              className={inputClassName}
                              value={feature.title}
                              disabled={saving}
                              placeholder="Premium quality"
                              onChange={(e) => updateFeature(feature.key, { title: e.target.value })}
                            />
                          </Field>
                        </div>
                        <Field label="Description" htmlFor={`feat-desc-${feature.key}`} required error={err}>
                          <input
                            id={`feat-desc-${feature.key}`}
                            type="text"
                            className={inputClassName}
                            value={feature.description}
                            disabled={saving}
                            placeholder="High-quality fabrics that withstand frequent washing"
                            onChange={(e) => updateFeature(feature.key, { description: e.target.value })}
                          />
                        </Field>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Remove feature"
                        title="Remove feature"
                        icon={Trash2}
                        disabled={saving}
                        className="self-start hover:bg-red-50 hover:text-red-600"
                        onClick={() => setForm({ ...form, features: form.features.filter((f) => f.key !== feature.key) })}
                      />
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}

/* ---------------------------------------------------------------------------
 * Testimonials
 * ------------------------------------------------------------------------- */

interface Testimonial {
  id: string
  name: string
  role: string
  content: string
  rating: number
  socialMediaSource?: string | null
  isActive: boolean
  sortOrder: number
}

interface TestimonialForm {
  name: string
  role: string
  content: string
  rating: number
  socialMediaSource: string
}

const EMPTY_TESTIMONIAL: TestimonialForm = { name: '', role: '', content: '', rating: 5, socialMediaSource: '' }

const SOCIAL_SOURCES: { value: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'facebook', label: 'Facebook', icon: Facebook },
  { value: 'instagram', label: 'Instagram', icon: Instagram },
  { value: 'messenger', label: 'Messenger', icon: MessageSquare },
  { value: 'whatsapp', label: 'WhatsApp', icon: Phone },
  { value: 'tiktok', label: 'TikTok', icon: Play },
]

function testimonialPutBody(item: Testimonial, overrides: Partial<Testimonial> = {}) {
  const merged = { ...item, ...overrides }
  return {
    name: merged.name,
    role: merged.role,
    content: merged.content,
    rating: merged.rating,
    socialMediaSource: merged.socialMediaSource || null,
    isActive: merged.isActive,
    sortOrder: merged.sortOrder,
  }
}

function Stars({ value, onChange, disabled }: { value: number; onChange?: (v: number) => void; disabled?: boolean }) {
  if (!onChange) {
    return (
      <span className="inline-flex" aria-label={`${value} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={cn('h-4 w-4', n <= value ? 'fill-amber-400 text-amber-400' : 'text-subtle')} />
        ))}
      </span>
    )
  }
  return (
    <div className="inline-flex gap-0.5" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          disabled={disabled}
          onClick={() => onChange(n)}
          className="rounded p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-pine disabled:opacity-50"
        >
          <Star className={cn('h-6 w-6 transition-colors', n <= value ? 'fill-amber-400 text-amber-400' : 'text-subtle hover:text-amber-300')} />
        </button>
      ))}
    </div>
  )
}

function TestimonialsEditor() {
  const toast = useToast()
  const confirm = useConfirm()
  const [items, setItems] = useState<Testimonial[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Testimonial | null>(null)
  const [form, setForm] = useState<TestimonialForm>(EMPTY_TESTIMONIAL)
  const [errors, setErrors] = useState<Partial<Record<keyof TestimonialForm, string>>>({})
  const [saving, setSaving] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      setLoadError(null)
      const res = await fetch('/api/admin/homepage/testimonials?all=true')
      if (!res.ok) throw new Error(await readError(res, 'Failed to load testimonials'))
      const data: Testimonial[] = await res.json()
      setItems([...data].sort((a, b) => a.sortOrder - b.sortOrder))
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openAdd = () => {
    setEditing(null)
    setForm(EMPTY_TESTIMONIAL)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (item: Testimonial) => {
    setEditing(item)
    setForm({ name: item.name, role: item.role, content: item.content, rating: item.rating, socialMediaSource: item.socialMediaSource || '' })
    setErrors({})
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
  }

  const update = (patch: Partial<TestimonialForm>) => {
    setForm({ ...form, ...patch })
    const cleared = { ...errors }
    for (const key of Object.keys(patch) as (keyof TestimonialForm)[]) delete cleared[key]
    setErrors(cleared)
  }

  const handleSave = async () => {
    const next: typeof errors = {}
    if (!form.name.trim()) next.name = 'Name is required.'
    if (!form.role.trim()) next.role = 'Role is required.'
    if (!form.content.trim()) next.content = 'Testimonial text is required.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSaving(true)
    try {
      const fields = {
        name: form.name.trim(),
        role: form.role.trim(),
        content: form.content.trim(),
        rating: form.rating,
        socialMediaSource: form.socialMediaSource || null,
      }
      if (editing) {
        await postJson(`/api/admin/homepage/testimonials?id=${editing.id}`, 'PUT', testimonialPutBody(editing, fields), 'Failed to update testimonial')
      } else {
        await postJson('/api/admin/homepage/testimonials', 'POST', { ...fields, isActive: true, sortOrder: items.length }, 'Failed to add testimonial')
      }
      toast.success(editing ? 'Testimonial updated' : 'Testimonial added')
      setModalOpen(false)
      setEditing(null)
      await fetchData()
    } catch (e) {
      toast.error('Could not save testimonial', (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item: Testimonial) => {
    await confirm({
      title: 'Delete testimonial?',
      description: `The testimonial from ${item.name} will be permanently deleted. This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/homepage/testimonials?id=${item.id}`, { method: 'DELETE' })
        if (!res.ok) throw new Error(await readError(res, 'Failed to delete testimonial'))
        toast.success('Testimonial deleted')
        await fetchData()
      },
    })
  }

  const toggleActive = async (item: Testimonial) => {
    setBusyId(item.id)
    try {
      await postJson(`/api/admin/homepage/testimonials?id=${item.id}`, 'PUT', testimonialPutBody(item, { isActive: !item.isActive }), 'Failed to update testimonial')
      toast.success(item.isActive ? 'Marked as hidden' : 'Marked as visible')
      await fetchData()
    } catch (e) {
      toast.error('Could not update', (e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const reordered = [...items]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    const changed = reordered.map((item, i) => ({ item, sortOrder: i })).filter(({ item, sortOrder }) => item.sortOrder !== sortOrder)
    setBusyId(items[index].id)
    setItems(reordered.map((item, i) => ({ ...item, sortOrder: i })))
    try {
      await Promise.all(
        changed.map(({ item, sortOrder }) =>
          postJson(`/api/admin/homepage/testimonials?id=${item.id}`, 'PUT', testimonialPutBody(item, { sortOrder }), 'Failed to reorder'),
        ),
      )
    } catch (e) {
      toast.error('Could not reorder', (e as Error).message)
    } finally {
      setBusyId(null)
      await fetchData()
    }
  }

  const activeCount = items.filter((i) => i.isActive).length

  return (
    <Card>
      <CardHeader
        title="Customer testimonials"
        description={loading ? 'Saved customer quotes.' : `${items.length} testimonial${items.length === 1 ? '' : 's'} · ${activeCount} marked visible.`}
        actions={
          <Button icon={Plus} onClick={openAdd} disabled={loading || !!loadError}>
            Add testimonial
          </Button>
        }
      />
      {loading ? (
        <LoadingState label="Loading testimonials…" className="min-h-[200px]" />
      ) : loadError ? (
        <ErrorState title="Could not load testimonials" message={loadError} onRetry={fetchData} className="min-h-[200px]" />
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line">
          <EmptyState
            icon={MessageCircle}
            title="No testimonials yet"
            description="Real customer reviews build trust. Add a quote, the customer's role and where it came from."
            action={
              <Button icon={Plus} onClick={openAdd}>
                Add your first testimonial
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.map((item, index) => {
            const source = SOCIAL_SOURCES.find((s) => s.value === item.socialMediaSource)
            const busy = busyId === item.id
            return (
              <li key={item.id} className={cn('flex flex-wrap items-start gap-3 p-3 sm:flex-nowrap sm:gap-4', !item.isActive && 'bg-[#f6f7f4]/60')}>
                <OrderButtons index={index} count={items.length} disabled={busyId !== null} onMove={(dir) => move(index, dir)} />
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold uppercase text-white">
                  {item.name.trim().charAt(0) || '?'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className={cn('text-sm font-medium', item.isActive ? 'text-ink' : 'text-muted')}>{item.name}</p>
                    <span className="text-xs text-muted">{item.role}</span>
                    <Stars value={item.rating} />
                    {source && (
                      <Badge tone="sky">
                        <source.icon className="h-3 w-3" />
                        {source.label}
                      </Badge>
                    )}
                    <Badge tone={item.isActive ? 'green' : 'slate'}>{item.isActive ? 'Visible' : 'Hidden'}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">&ldquo;{item.content}&rdquo;</p>
                </div>
                <div className="flex w-full flex-shrink-0 items-center justify-end gap-1 sm:w-auto">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={item.isActive ? 'Mark as hidden' : 'Mark as visible'}
                    title={item.isActive ? 'Mark as hidden' : 'Mark as visible'}
                    icon={item.isActive ? Eye : EyeOff}
                    loading={busy}
                    disabled={busyId !== null && !busy}
                    onClick={() => toggleActive(item)}
                  />
                  <Button variant="ghost" size="sm" aria-label="Edit" title="Edit" icon={Pencil} disabled={busy} onClick={() => openEdit(item)} />
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Delete"
                    title="Delete"
                    icon={Trash2}
                    disabled={busy}
                    className="hover:bg-red-50 hover:text-red-600"
                    onClick={() => handleDelete(item)}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        locked={saving}
        size="lg"
        title={editing ? 'Edit testimonial' : 'Add testimonial'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editing ? 'Save changes' : 'Add testimonial'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer name" htmlFor="t-name" required error={errors.name}>
              <input id="t-name" type="text" className={inputClassName} value={form.name} disabled={saving} placeholder="Amira B." onChange={(e) => update({ name: e.target.value })} />
            </Field>
            <Field label="Role" htmlFor="t-role" required error={errors.role}>
              <input id="t-role" type="text" className={inputClassName} value={form.role} disabled={saving} placeholder="Medical student, Nurse…" onChange={(e) => update({ role: e.target.value })} />
            </Field>
          </div>
          <Field label="Testimonial" htmlFor="t-content" required error={errors.content}>
            <textarea id="t-content" rows={4} className={inputClassName} value={form.content} disabled={saving} placeholder="What did the customer say?" onChange={(e) => update({ content: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className={labelClassName}>Rating</span>
              <Stars value={form.rating} onChange={(rating) => update({ rating })} disabled={saving} />
            </div>
            <Field label="Source" htmlFor="t-source" hint="Where the review was posted (optional).">
              <select id="t-source" className={inputClassName} value={form.socialMediaSource} disabled={saving} onChange={(e) => update({ socialMediaSource: e.target.value })}>
                <option value="">Not specified</option>
                {SOCIAL_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </Modal>
    </Card>
  )
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function HomepageEditorPage() {
  const [active, setActive] = useState<SectionId>('hero')
  const [dirty, setDirty] = useState<Partial<Record<SectionId, boolean>>>({})

  const setSectionDirty = useCallback((id: SectionId, value: boolean) => {
    setDirty((prev) => (prev[id] === value ? prev : { ...prev, [id]: value }))
  }, [])
  const onHeroDirty = useCallback((v: boolean) => setSectionDirty('hero', v), [setSectionDirty])
  const onNewsletterDirty = useCallback((v: boolean) => setSectionDirty('newsletter', v), [setSectionDirty])
  const onAboutDirty = useCallback((v: boolean) => setSectionDirty('about', v), [setSectionDirty])

  const anyDirty = Object.values(dirty).some(Boolean)
  useEffect(() => {
    if (!anyDirty) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [anyDirty])

  return (
    <PageContainer>
      <PageHeader
        title="Homepage"
        description="Edit the content of each section of the storefront homepage. Sections save independently."
        actions={
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-field bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-[#f6f7f4] focus:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2"
          >
            <ExternalLink className="h-4 w-4" />
            View live site
          </a>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Homepage sections" className="lg:sticky lg:top-6 lg:self-start">
          <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1.5 shadow-sm lg:flex-col lg:overflow-visible">
            {SECTIONS.map((section) => {
              const isActive = active === section.id
              const isDirty = !!dirty[section.id]
              return (
                <button
                  key={section.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActive(section.id)}
                  className={cn(
                    'flex flex-shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                    isActive ? 'bg-ink text-white' : 'text-muted hover:bg-mist hover:text-ink',
                  )}
                >
                  <section.icon className="h-4 w-4 flex-shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{section.label}</span>
                    <span className={cn('hidden text-xs font-normal lg:block', isActive ? 'text-subtle' : 'text-subtle')}>{section.description}</span>
                  </span>
                  {isDirty && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-amber-400" aria-label="Unsaved changes" title="Unsaved changes" />}
                </button>
              )
            })}
          </div>
        </nav>

        {/* All sections stay mounted so unsaved edits survive switching tabs. */}
        <div className="min-w-0">
          <div className={active === 'hero' ? '' : 'hidden'}>
            <HeroEditor onDirtyChange={onHeroDirty} />
          </div>
          <div className={active === 'categories' ? '' : 'hidden'}>
            <StorefrontNote>
              Shown on the home page as a category card plus a row of up to four of its products. A featured category only appears while it
              is visible here, the category itself is active and it contains at least one product.
            </StorefrontNote>
            <FeaturedCategories />
          </div>
          <div className={active === 'products' ? '' : 'hidden'}>
            <StorefrontNote>
              Not shown on the home page since the redesign. The home page now lists products from the featured categories; this list is
              kept, but changes here have no effect on the storefront.
            </StorefrontNote>
            <FeaturedProducts />
          </div>
          <div className={active === 'testimonials' ? '' : 'hidden'}>
            <StorefrontNote>
              Not shown on the home page since the redesign. Testimonials are kept, but adding, hiding or reordering them has no effect on
              the storefront.
            </StorefrontNote>
            <TestimonialsEditor />
          </div>
          <div className={active === 'newsletter' ? '' : 'hidden'}>
            <StorefrontNote>
              Not shown on the home page since the redesign. The newsletter band on the home page uses fixed text; what you save here is
              kept but not displayed.
            </StorefrontNote>
            <NewsletterEditor onDirtyChange={onNewsletterDirty} />
          </div>
          <div className={active === 'about' ? '' : 'hidden'}>
            <StorefrontNote>
              Not shown on the home page since the redesign. The three trust points under the hero are fixed text; what you save here is
              kept but not displayed.
            </StorefrontNote>
            <AboutEditor onDirtyChange={onAboutDirty} />
          </div>
        </div>
      </div>
    </PageContainer>
  )
}
