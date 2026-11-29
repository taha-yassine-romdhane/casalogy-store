"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Image as ImageIcon, LayoutGrid, Pencil, Plus, Trash2 } from 'lucide-react'
import ImageUpload from './ImageUpload'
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
  inputClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'

interface Category {
  id: string
  name: string
  slug: string
  description?: string | null
  image?: string | null
  isActive?: boolean
}

interface FeaturedCategory {
  id: string
  categoryId: string
  title?: string | null
  description?: string | null
  imageUrl?: string | null
  isActive: boolean
  sortOrder: number
  category?: Category
}

interface FormState {
  categoryId: string
  title: string
  description: string
  imageUrl: string
}

const EMPTY_FORM: FormState = { categoryId: '', title: '', description: '', imageUrl: '' }

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json()
    return body?.error || body?.message || fallback
  } catch {
    return fallback
  }
}

/** Full PUT body: the API writes every field it receives, so always send the complete record. */
function toPutBody(item: FeaturedCategory, overrides: Partial<FeaturedCategory> = {}) {
  const merged = { ...item, ...overrides }
  return {
    categoryId: merged.categoryId,
    title: merged.title || null,
    description: merged.description || null,
    imageUrl: merged.imageUrl || null,
    isActive: merged.isActive,
    sortOrder: merged.sortOrder,
  }
}

export default function FeaturedCategories() {
  const toast = useToast()
  const confirm = useConfirm()

  const [items, setItems] = useState<FeaturedCategory[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<FeaturedCategory | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    try {
      setLoadError(null)
      const [featuredRes, categoriesRes] = await Promise.all([
        fetch('/api/admin/homepage/featured-categories'),
        fetch('/api/admin/categories'),
      ])
      if (!featuredRes.ok) throw new Error(await readError(featuredRes, 'Failed to load featured categories'))
      if (!categoriesRes.ok) throw new Error(await readError(categoriesRes, 'Failed to load categories'))
      const featured: FeaturedCategory[] = await featuredRes.json()
      setItems([...featured].sort((a, b) => a.sortOrder - b.sortOrder))
      setCategories(await categoriesRes.json())
    } catch (error) {
      setLoadError((error as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Retry after a failed load: show the spinner, never the "nothing featured yet" state.
  const retryLoad = () => {
    setLoading(true)
    fetchData()
  }

  const featuredCategoryIds = useMemo(() => new Set(items.map((i) => i.categoryId)), [items])
  const selectableCategories = useMemo(
    () => categories.filter((c) => !featuredCategoryIds.has(c.id) || c.id === editing?.categoryId),
    [categories, featuredCategoryIds, editing],
  )

  const openAdd = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (item: FeaturedCategory) => {
    setEditing(item)
    setForm({
      categoryId: item.categoryId,
      title: item.title || '',
      description: item.description || '',
      imageUrl: item.imageUrl || '',
    })
    setFormError(null)
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
  }

  const handleSave = async () => {
    if (saving) return
    if (!form.categoryId) {
      setFormError('Choose a category first.')
      return
    }
    setFormError(null)
    setSaving(true)
    try {
      const url = editing
        ? `/api/admin/homepage/featured-categories?id=${editing.id}`
        : '/api/admin/homepage/featured-categories'
      const body = editing
        ? toPutBody(editing, {
            categoryId: form.categoryId,
            title: form.title.trim(),
            description: form.description.trim(),
            imageUrl: form.imageUrl,
          })
        : {
            categoryId: form.categoryId,
            title: form.title.trim() || null,
            description: form.description.trim() || null,
            imageUrl: form.imageUrl || null,
            isActive: true,
            sortOrder: items.length,
          }
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(await readError(res, 'Failed to save featured category'))
      toast.success(editing ? 'Featured category updated' : 'Category added to homepage')
      setModalOpen(false)
      setEditing(null)
      await fetchData()
    } catch (error) {
      toast.error('Could not save', (error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item: FeaturedCategory) => {
    const name = item.title || item.category?.name || 'this category'
    await confirm({
      title: 'Remove from homepage?',
      description: `"${name}" will no longer be featured on the homepage. The category itself is not deleted.`,
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/homepage/featured-categories?id=${item.id}`, { method: 'DELETE' })
        if (!res.ok) throw new Error(await readError(res, 'Failed to remove featured category'))
        toast.success('Removed from homepage')
        await fetchData()
      },
    })
  }

  const toggleActive = async (item: FeaturedCategory) => {
    setBusyId(item.id)
    try {
      const res = await fetch(`/api/admin/homepage/featured-categories?id=${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPutBody(item, { isActive: !item.isActive })),
      })
      if (!res.ok) throw new Error(await readError(res, 'Failed to update featured category'))
      toast.success(item.isActive ? 'Hidden from homepage' : 'Visible on homepage')
      await fetchData()
    } catch (error) {
      toast.error('Could not update', (error as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    const reordered = [...items]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    const changed = reordered
      .map((item, i) => ({ item, sortOrder: i }))
      .filter(({ item, sortOrder }) => item.sortOrder !== sortOrder)
    setBusyId(items[index].id)
    // Optimistic update so the row moves immediately.
    setItems(reordered.map((item, i) => ({ ...item, sortOrder: i })))
    try {
      const results = await Promise.all(
        changed.map(({ item, sortOrder }) =>
          fetch(`/api/admin/homepage/featured-categories?id=${item.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(toPutBody(item, { sortOrder })),
          }),
        ),
      )
      const failed = results.find((r) => !r.ok)
      if (failed) throw new Error(await readError(failed, 'Failed to reorder'))
    } catch (error) {
      toast.error('Could not reorder', (error as Error).message)
    } finally {
      setBusyId(null)
      await fetchData()
    }
  }

  const activeCount = items.filter((i) => i.isActive).length

  return (
    <Card>
      <CardHeader
        title="Featured categories"
        description={
          loading
            ? 'Categories highlighted on the homepage.'
            : `${items.length} featured · ${activeCount} visible on the homepage. Order here is the order shown on the site.`
        }
        actions={
          <Button icon={Plus} onClick={openAdd} disabled={loading || !!loadError}>
            Add category
          </Button>
        }
      />

      {loading ? (
        <LoadingState label="Loading featured categories…" className="min-h-[200px]" />
      ) : loadError ? (
        <ErrorState title="Could not load featured categories" message={loadError} onRetry={retryLoad} className="min-h-[200px]" />
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line">
          <EmptyState
            icon={LayoutGrid}
            title="No featured categories yet"
            description="Pick the categories you want customers to see first on the homepage."
            action={
              <Button icon={Plus} onClick={openAdd}>
                Add your first category
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.map((item, index) => {
            const image = item.imageUrl || item.category?.image
            const name = item.title || item.category?.name || 'Untitled'
            const busy = busyId === item.id
            return (
              <li key={item.id} className={`flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:gap-4 ${item.isActive ? '' : 'bg-[#f6f7f4]/60'}`}>
                <div className="flex flex-col">
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={busy || index === 0}
                    onClick={() => move(index, -1)}
                    className="rounded p-1 text-subtle hover:bg-mist hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={busy || index === items.length - 1}
                    onClick={() => move(index, 1)}
                    className="rounded p-1 text-subtle hover:bg-mist hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex h-14 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-mist">
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={name} className={`h-full w-full object-cover ${item.isActive ? '' : 'opacity-60'}`} />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-subtle" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`truncate text-sm font-medium ${item.isActive ? 'text-ink' : 'text-muted'}`}>{name}</p>
                    {item.title && item.category?.name && (
                      <span className="truncate text-xs text-subtle">({item.category.name})</span>
                    )}
                    <Badge tone={item.isActive ? 'green' : 'slate'}>{item.isActive ? 'Visible' : 'Hidden'}</Badge>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                    {item.description || item.category?.description || 'No description'}
                  </p>
                </div>

                <div className="flex w-full flex-shrink-0 items-center justify-end gap-1 sm:w-auto">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={item.isActive ? 'Hide from homepage' : 'Show on homepage'}
                    title={item.isActive ? 'Hide from homepage' : 'Show on homepage'}
                    icon={item.isActive ? Eye : EyeOff}
                    loading={busy}
                    onClick={() => toggleActive(item)}
                  />
                  <Button variant="ghost" size="sm" aria-label="Edit" title="Edit" icon={Pencil} disabled={busy} onClick={() => openEdit(item)} />
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Remove"
                    title="Remove from homepage"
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
        title={editing ? 'Edit featured category' : 'Add featured category'}
        description="Optional overrides replace the category's own name, description and image on the homepage only."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving} disabled={!form.categoryId}>
              {editing ? 'Save changes' : 'Add to homepage'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label="Category" htmlFor="fc-category" required error={formError ?? undefined}>
            <select
              id="fc-category"
              className={inputClassName}
              value={form.categoryId}
              disabled={saving}
              onChange={(e) => {
                setForm({ ...form, categoryId: e.target.value })
                setFormError(null)
              }}
            >
              <option value="">Choose a category…</option>
              {selectableCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.isActive === false ? ' (inactive)' : ''}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Custom title" htmlFor="fc-title" hint="Leave empty to use the category name.">
              <input
                id="fc-title"
                type="text"
                className={inputClassName}
                value={form.title}
                disabled={saving}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Scrubs for women"
              />
            </Field>
            <Field label="Custom description" htmlFor="fc-description" hint="Leave empty to use the category description.">
              <input
                id="fc-description"
                type="text"
                className={inputClassName}
                value={form.description}
                disabled={saving}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Short line shown under the title"
              />
            </Field>
          </div>

          <Field label="Image" hint="Leave empty to use the category's own image. Recommended 800×450px.">
            <ImageUpload value={form.imageUrl} onChange={(url) => setForm({ ...form, imageUrl: url })} placeholder="Drop a category image here or click to browse" />
          </Field>
        </div>
      </Modal>
    </Card>
  )
}
