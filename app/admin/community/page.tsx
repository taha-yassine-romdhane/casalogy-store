"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Edit,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutTemplate,
  Megaphone,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react'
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
  labelClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (mirror app/api/admin/community)
 * ------------------------------------------------------------------------- */

type SectionType = 'HERO' | 'EVENT' | 'GALLERY' | 'TEXT' | 'HIGHLIGHT'

interface CommunitySection {
  id: string
  type: SectionType
  title: string
  subtitle?: string | null
  description?: string | null
  imageUrl?: string | null
  imageUrls?: string[] | null
  eventDate?: string | null
  eventLocation?: string | null
  buttonText?: string | null
  buttonLink?: string | null
  isActive: boolean
  sortOrder: number
  createdAt: string
}

type IconType = React.ComponentType<{ className?: string }>

const TYPE_META: Record<SectionType, { label: string; hint: string; icon: IconType }> = {
  HERO: { label: 'Hero banner', hint: 'Large banner with a background image', icon: LayoutTemplate },
  EVENT: { label: 'Event', hint: 'A dated event with a location', icon: Calendar },
  GALLERY: { label: 'Photo gallery', hint: 'A grid of photos', icon: ImageIcon },
  TEXT: { label: 'Text section', hint: 'A heading and a paragraph', icon: Type },
  HIGHLIGHT: { label: 'Highlight', hint: 'Image, text and a button', icon: Star },
}

const SECTION_TYPES = Object.keys(TYPE_META) as SectionType[]
const TYPES_WITH_IMAGE: SectionType[] = ['HERO', 'EVENT', 'HIGHLIGHT']
const TYPES_WITH_BUTTON: SectionType[] = ['HERO', 'EVENT', 'HIGHLIGHT']

const EMPTY_FORM = {
  type: 'EVENT' as SectionType,
  title: '',
  subtitle: '',
  description: '',
  eventDate: '',
  eventLocation: '',
  buttonText: '',
  buttonLink: '',
}

type SectionForm = typeof EMPTY_FORM
type FormErrors = Partial<Record<'title' | 'image' | 'gallery' | 'buttonText' | 'buttonLink', string>>

async function readError(response: Response, fallback: string) {
  try {
    const data = await response.json()
    return typeof data?.error === 'string' ? `${fallback} (${data.error})` : fallback
  } catch {
    return fallback
  }
}

const formatEventDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function CommunityAdminPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [sections, setSections] = useState<CommunitySection[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [modal, setModal] = useState<{ open: boolean; section: CommunitySection | null }>({ open: false, section: null })
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)

  const fetchSections = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetch('/api/admin/community')
      if (!res.ok) throw new Error(await readError(res, `The server answered with an error (${res.status}).`))
      const data = await res.json()
      setSections(Array.isArray(data?.sections) ? data.sections : [])
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Check your connection and try again.'
      if (mode === 'initial') setError(message)
      else toast.error('Could not refresh the sections', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchSections('initial')
  }, [fetchSections])

  const stats = useMemo(() => {
    const visible = sections.filter((s) => s.isActive).length
    return { total: sections.length, visible, hidden: sections.length - visible }
  }, [sections])

  const openCreate = () => setModal({ open: true, section: null })
  const openEdit = (section: CommunitySection) => setModal({ open: true, section })
  const closeModal = () => setModal((m) => ({ ...m, open: false }))

  const handleToggleActive = async (s: CommunitySection) => {
    if (busyId) return
    setBusyId(s.id)
    try {
      const res = await fetch(`/api/admin/community/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !s.isActive }),
      })
      if (!res.ok) throw new Error(await readError(res, 'The change was not saved. Try again.'))
      setSections((prev) => prev.map((x) => (x.id === s.id ? { ...x, isActive: !x.isActive } : x)))
      toast.success(
        s.isActive ? 'Section hidden' : 'Section visible',
        s.isActive
          ? `"${s.title}" no longer shows on the community page.`
          : `"${s.title}" now shows on the community page.`,
      )
    } catch (err) {
      toast.error(
        s.isActive ? 'Could not hide the section' : 'Could not show the section',
        err instanceof Error ? err.message : undefined,
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (s: CommunitySection) => {
    const confirmed = await confirm({
      title: `Delete "${s.title}"?`,
      description:
        'This section will be removed from the community page for good. This cannot be undone. To take it off the page for a while, hide it instead.',
      confirmLabel: 'Delete section',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/community/${s.id}`, { method: 'DELETE' })
        if (!res.ok) throw new Error(await readError(res, 'The section was not deleted. Try again.'))
      },
    })
    if (confirmed) {
      setSections((prev) => prev.filter((x) => x.id !== s.id))
      toast.success('Section deleted', `"${s.title}" was removed from the community page.`)
    }
  }

  const handleReorder = async (id: string, dir: 'up' | 'down') => {
    if (reordering) return
    const idx = sections.findIndex((s) => s.id === id)
    if (idx === -1) return
    if ((dir === 'up' && idx === 0) || (dir === 'down' && idx === sections.length - 1)) return

    const newSections = [...sections]
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1
    ;[newSections[idx], newSections[swapIdx]] = [newSections[swapIdx], newSections[idx]]

    // Reassign sortOrder
    const updated = newSections.map((s, i) => ({ ...s, sortOrder: i }))
    setSections(updated)
    setReordering(true)

    try {
      const responses = await Promise.all(
        updated.map((s) =>
          fetch(`/api/admin/community/${s.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sortOrder: s.sortOrder }),
          }),
        ),
      )
      if (responses.some((r) => !r.ok)) throw new Error('save failed')
      toast.success('Order saved', `"${sections[idx].title}" moved ${dir}.`)
    } catch {
      toast.error('Could not save the new order', 'The list below shows the order that is currently saved.')
      await fetchSections()
    } finally {
      setReordering(false)
    }
  }

  const header = (actions?: React.ReactNode) => (
    <PageHeader
      title="Community page"
      description="Sections, events and photos shown on the storefront community page, in the order listed here."
      actions={actions}
    />
  )

  if (loading) {
    return (
      <PageContainer>
        {header()}
        <LoadingState label="Loading sections…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        {header()}
        <ErrorState title="Could not load the community sections" message={error} onRetry={() => fetchSections('initial')} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      {header(
        <>
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchSections()}>
            Refresh
          </Button>
          <Button icon={Plus} onClick={openCreate}>
            Add section
          </Button>
        </>,
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Sections" value={stats.total} icon={Megaphone} color="slate" />
        <StatCard label="Visible on the page" value={stats.visible} icon={Eye} color="emerald" />
        <StatCard
          label="Hidden"
          value={stats.hidden}
          icon={EyeOff}
          color="slate"
          hint={stats.hidden > 0 ? 'Not shown to customers' : undefined}
        />
      </div>

      {sections.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={Megaphone}
            title="No sections yet"
            description="The community page is empty. Add a hero banner, an event or a photo gallery to start filling it."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Add the first section
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {sections.map((s, idx) => {
            const meta = TYPE_META[s.type] ?? TYPE_META.TEXT
            const TypeIcon = meta.icon
            const thumbnail = s.imageUrl || s.imageUrls?.[0] || null
            const photoCount = s.imageUrls?.length ?? 0
            const busy = busyId === s.id
            return (
              <li key={s.id}>
                <Card padded={false} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                  <div className={cn('flex min-w-0 flex-1 items-center gap-4', !s.isActive && 'opacity-60')}>
                    <div className="relative flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-mist text-subtle">
                      {thumbnail ? (
                        <Image src={thumbnail} alt="" fill sizes="64px" className="object-cover" />
                      ) : (
                        <TypeIcon className="h-6 w-6" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-subtle">#{idx + 1}</span>
                        <Badge tone="slate">
                          <TypeIcon className="h-3 w-3" />
                          {meta.label}
                        </Badge>
                        {s.isActive ? <Badge tone="green">Visible</Badge> : <Badge tone="amber">Hidden</Badge>}
                      </div>
                      <p className="truncate font-semibold text-ink">{s.title}</p>
                      {s.subtitle && <p className="truncate text-sm text-muted">{s.subtitle}</p>}
                      {s.eventDate && (
                        <p className="mt-0.5 truncate text-xs text-moss">
                          {formatEventDate(s.eventDate)}
                          {s.eventLocation && ` · ${s.eventLocation}`}
                        </p>
                      )}
                      {s.type === 'GALLERY' && (
                        <p className="mt-0.5 text-xs text-subtle">
                          {photoCount} photo{photoCount !== 1 ? 's' : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 border-t border-line pt-3 sm:flex-shrink-0 sm:justify-end sm:border-0 sm:pt-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={ChevronUp}
                      disabled={idx === 0 || reordering}
                      onClick={() => handleReorder(s.id, 'up')}
                      aria-label={`Move "${s.title}" up`}
                      title="Move up"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={ChevronDown}
                      disabled={idx === sections.length - 1 || reordering}
                      onClick={() => handleReorder(s.id, 'down')}
                      aria-label={`Move "${s.title}" down`}
                      title="Move down"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={s.isActive ? EyeOff : Eye}
                      loading={busy}
                      disabled={busyId !== null && !busy}
                      onClick={() => handleToggleActive(s)}
                      title={s.isActive ? 'Hide from the community page' : 'Show on the community page'}
                    >
                      {s.isActive ? 'Hide' : 'Show'}
                    </Button>
                    <Button variant="ghost" size="sm" icon={Edit} disabled={busy} onClick={() => openEdit(s)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      disabled={busy}
                      onClick={() => handleDelete(s)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      Delete
                    </Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {modal.open && (
        <SectionModal
          section={modal.section}
          onClose={closeModal}
          onSaved={async () => {
            closeModal()
            await fetchSections()
          }}
        />
      )}
    </PageContainer>
  )
}

/* ---------------------------------------------------------------------------
 * Add / edit modal
 * ------------------------------------------------------------------------- */

function SectionModal({
  section,
  onClose,
  onSaved,
}: {
  section: CommunitySection | null
  onClose: () => void
  onSaved: () => Promise<void> | void
}) {
  const toast = useToast()
  const isEdit = section !== null

  const [form, setForm] = useState<SectionForm>(() =>
    section
      ? {
          type: section.type,
          title: section.title,
          subtitle: section.subtitle || '',
          description: section.description || '',
          eventDate: section.eventDate ? section.eventDate.split('T')[0] : '',
          eventLocation: section.eventLocation || '',
          buttonText: section.buttonText || '',
          buttonLink: section.buttonLink || '',
        }
      : EMPTY_FORM,
  )
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(section?.imageUrl || null)
  const [galleryFiles, setGalleryFiles] = useState<File[]>([])
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>(section?.imageUrls || [])
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const imageRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const needsImage = TYPES_WITH_IMAGE.includes(form.type)
  const hasButton = TYPES_WITH_BUTTON.includes(form.type)
  const isGallery = form.type === 'GALLERY'
  const isEvent = form.type === 'EVENT'

  const update = <K extends keyof SectionForm>(key: K, value: SectionForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, image: `"${file.name}" is not an image. Choose a JPG, PNG or WebP file.` }))
      return
    }
    setErrors((prev) => ({ ...prev, image: undefined }))
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const clearNewImage = () => {
    setImageFile(null)
    setImagePreview(section?.imageUrl || null)
  }

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) return
    const notImages = files.filter((f) => !f.type.startsWith('image/'))
    if (notImages.length > 0) {
      setErrors((prev) => ({
        ...prev,
        gallery: `${notImages.length === 1 ? `"${notImages[0].name}" is not an image` : `${notImages.length} of the chosen files are not images`}. Choose only JPG, PNG or WebP files.`,
      }))
      return
    }
    setErrors((prev) => ({ ...prev, gallery: undefined }))
    setGalleryFiles(files)
    setGalleryPreviews(files.map((f) => URL.createObjectURL(f)))
  }

  const clearNewGallery = () => {
    setGalleryFiles([])
    setGalleryPreviews(section?.imageUrls || [])
  }

  const validate = (): FormErrors => {
    const next: FormErrors = {}
    if (!form.title.trim()) next.title = 'Enter a title. It is the heading customers see for this section.'
    if (isGallery && galleryFiles.length === 0 && galleryPreviews.length === 0) {
      next.gallery = 'Choose at least one photo for the gallery.'
    }
    if (hasButton) {
      if (form.buttonText.trim() && !form.buttonLink.trim()) {
        next.buttonLink = 'Enter where the button should go, e.g. /products.'
      }
      if (form.buttonLink.trim() && !form.buttonText.trim()) {
        next.buttonText = 'Enter the text shown on the button, or clear the link.'
      }
    }
    return next
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (savingRef.current) return
    const found = validate()
    setErrors((prev) => ({ ...found, image: prev.image }))
    if (Object.values(found).some(Boolean)) return

    savingRef.current = true
    setSaving(true)
    setSubmitError(null)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => {
        // When editing, send empty fields too so a subtitle, date or button can be cleared
        if (v || section) fd.append(k, v)
      })
      if (imageFile) fd.append('image', imageFile)
      galleryFiles.forEach((f) => fd.append('gallery', f))

      const url = section ? `/api/admin/community/${section.id}` : '/api/admin/community'
      const method = section ? 'PATCH' : 'POST'
      const res = await fetch(url, { method, body: fd })
      if (!res.ok) {
        throw new Error(
          await readError(
            res,
            res.status === 413
              ? 'The images are too large for the server. Use smaller files and try again.'
              : 'The section was not saved. Try again.',
          ),
        )
      }
      toast.success(
        isEdit ? 'Section updated' : 'Section added',
        isEdit ? `Changes to "${form.title}" are saved.` : `"${form.title}" was added at the end of the community page.`,
      )
      await onSaved()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The section was not saved. Check your connection and try again.'
      setSubmitError(message)
      toast.error(isEdit ? 'Could not save the changes' : 'Could not add the section', message)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={saving}
      size="lg"
      title={isEdit ? 'Edit section' : 'Add section'}
      description={
        isEdit
          ? 'Changes show on the community page as soon as you save.'
          : 'The new section is added at the end of the page and is visible straight away.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="community-section-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Add section'}
          </Button>
        </>
      }
    >
      <form id="community-section-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <fieldset disabled={saving}>
          <legend className={labelClassName}>Section type</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {SECTION_TYPES.map((t) => {
              const Icon = TYPE_META[t].icon
              const selected = form.type === t
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update('type', t)}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-center text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-pine',
                    selected ? 'border-ink bg-ink text-white' : 'border-field bg-white text-muted hover:bg-mist hover:text-ink',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {TYPE_META[t].label}
                </button>
              )
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted">{TYPE_META[form.type].hint}.</p>
        </fieldset>

        <Field label="Title" htmlFor="section-title" required error={errors.title}>
          <input
            id="section-title"
            type="text"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            placeholder="e.g. Scrubs Day at the Faculty of Medicine"
            className={inputClassName}
            disabled={saving}
            aria-invalid={Boolean(errors.title)}
          />
        </Field>

        <Field label="Subtitle" htmlFor="section-subtitle" hint="Optional. A short line shown under the title.">
          <input
            id="section-subtitle"
            type="text"
            value={form.subtitle}
            onChange={(e) => update('subtitle', e.target.value)}
            placeholder="Short subtitle or tagline"
            className={inputClassName}
            disabled={saving}
          />
        </Field>

        {form.type !== 'HERO' && (
          <Field label="Description" htmlFor="section-description" hint="Optional. The body text of the section.">
            <textarea
              id="section-description"
              rows={3}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Full description or body text"
              className={cn(inputClassName, 'resize-none')}
              disabled={saving}
            />
          </Field>
        )}

        {isEvent && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Event date" htmlFor="section-event-date">
              <input
                id="section-event-date"
                type="date"
                value={form.eventDate}
                onChange={(e) => update('eventDate', e.target.value)}
                className={inputClassName}
                disabled={saving}
              />
            </Field>
            <Field label="Location" htmlFor="section-event-location">
              <input
                id="section-event-location"
                type="text"
                value={form.eventLocation}
                onChange={(e) => update('eventLocation', e.target.value)}
                placeholder="e.g. Tunis, Tunisia"
                className={inputClassName}
                disabled={saving}
              />
            </Field>
          </div>
        )}

        {hasButton && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Button text"
              htmlFor="section-button-text"
              error={errors.buttonText}
              hint="Optional. Leave both button fields empty for no button."
            >
              <input
                id="section-button-text"
                type="text"
                value={form.buttonText}
                onChange={(e) => update('buttonText', e.target.value)}
                placeholder="e.g. Learn more"
                className={inputClassName}
                disabled={saving}
                aria-invalid={Boolean(errors.buttonText)}
              />
            </Field>
            <Field
              label="Button link"
              htmlFor="section-button-link"
              error={errors.buttonLink}
              hint="A page on the store (/products) or a full address (https://…)."
            >
              <input
                id="section-button-link"
                type="text"
                value={form.buttonLink}
                onChange={(e) => update('buttonLink', e.target.value)}
                placeholder="e.g. /products"
                className={inputClassName}
                disabled={saving}
                aria-invalid={Boolean(errors.buttonLink)}
              />
            </Field>
          </div>
        )}

        {needsImage && (
          <Field
            label={form.type === 'HERO' ? 'Background image' : 'Cover image'}
            htmlFor="section-image"
            error={errors.image}
            hint={
              imageFile
                ? `"${imageFile.name}" will replace the current image when you save.`
                : 'Optional. JPG, PNG or WebP. A wide image works best.'
            }
          >
            <input
              id="section-image"
              ref={imageRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="sr-only"
              disabled={saving}
            />
            {imagePreview ? (
              <div className="relative h-40 overflow-hidden rounded-lg border border-line bg-stone">
                <Image src={imagePreview} alt="Selected image preview" fill sizes="(max-width: 672px) 100vw, 624px" className="object-cover" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => imageRef.current?.click()}
                disabled={saving}
                className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-field bg-white px-4 py-8 text-sm text-muted transition-colors hover:border-pine hover:bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-pine"
              >
                <ImageIcon className="h-8 w-8 text-subtle" />
                Choose an image
              </button>
            )}
            {imagePreview && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon={Upload} disabled={saving} onClick={() => imageRef.current?.click()}>
                  {imageFile ? 'Choose a different image' : 'Replace image'}
                </Button>
                {imageFile && (
                  <Button variant="ghost" size="sm" icon={X} disabled={saving} onClick={clearNewImage}>
                    {section?.imageUrl ? 'Keep the current image' : 'Remove'}
                  </Button>
                )}
              </div>
            )}
          </Field>
        )}

        {isGallery && (
          <Field
            label="Photos"
            htmlFor="section-gallery"
            required
            error={errors.gallery}
            hint={
              galleryFiles.length > 0
                ? isEdit && (section?.imageUrls?.length ?? 0) > 0
                  ? `${galleryFiles.length} new photo${galleryFiles.length === 1 ? '' : 's'} will replace all ${section?.imageUrls?.length} current photos when you save.`
                  : `${galleryFiles.length} photo${galleryFiles.length === 1 ? '' : 's'} selected.`
                : isEdit
                  ? 'Choosing new photos replaces the whole gallery. Leave as is to keep the current photos.'
                  : 'Select all the photos for the gallery in one go.'
            }
          >
            <input
              id="section-gallery"
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleGalleryChange}
              className="sr-only"
              disabled={saving}
            />
            {galleryPreviews.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {galleryPreviews.map((src, i) => (
                  <div key={`${src}-${i}`} className="relative aspect-square overflow-hidden rounded-lg border border-line bg-stone">
                    <Image src={src} alt={`Photo ${i + 1}`} fill sizes="160px" className="object-cover" />
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                disabled={saving}
                className={cn(
                  'flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed bg-white px-4 py-8 text-sm text-muted transition-colors hover:border-pine hover:bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-pine',
                  errors.gallery ? 'border-red-300' : 'border-field',
                )}
              >
                <ImageIcon className="h-8 w-8 text-subtle" />
                Choose photos
              </button>
            )}
            {galleryPreviews.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon={Upload} disabled={saving} onClick={() => galleryRef.current?.click()}>
                  {galleryFiles.length > 0 ? 'Choose different photos' : 'Replace photos'}
                </Button>
                {galleryFiles.length > 0 && (
                  <Button variant="ghost" size="sm" icon={X} disabled={saving} onClick={clearNewGallery}>
                    {(section?.imageUrls?.length ?? 0) > 0 ? 'Keep the current photos' : 'Clear selection'}
                  </Button>
                )}
              </div>
            )}
          </Field>
        )}

        {submitError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </p>
        )}
      </form>
    </Modal>
  )
}
