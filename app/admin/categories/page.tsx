"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Edit, FolderTree, ImageIcon, Package, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react'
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
  TableWrapper,
  inputClassName,
  tableClassName,
  tdClassName,
  thClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'

interface Category {
  id: string
  name: string
  slug: string
  description?: string | null
  image?: string | null
  parentId?: string | null
  isActive: boolean
  sortOrder: number
  productCount?: number
  createdAt: string
  updatedAt: string
}

type StatusFilter = 'all' | 'active' | 'inactive'

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

async function readError(response: Response, fallback: string) {
  try {
    const data = await response.json()
    return typeof data?.error === 'string' ? data.error : fallback
  } catch {
    return fallback
  }
}

export default function CategoriesPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const [modal, setModal] = useState<{ open: boolean; category: Category | null }>({ open: false, category: null })
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchCategories = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const response = await fetch('/api/admin/categories', { cache: 'no-store' })
      if (!response.ok) throw new Error(await readError(response, 'Failed to load categories'))
      const data: Category[] = await response.json()
      setCategories(Array.isArray(data) ? data : [])
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load categories'
      if (mode === 'initial') setError(message)
      else toast.error('Could not refresh categories', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchCategories('initial')
  }, [fetchCategories])

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const filtered = useMemo(
    () =>
      categories.filter((category) => {
        if (status === 'active' && !category.isActive) return false
        if (status === 'inactive' && category.isActive) return false
        if (!search) return true
        return (
          category.name.toLowerCase().includes(search) ||
          category.slug.toLowerCase().includes(search) ||
          (category.description ?? '').toLowerCase().includes(search)
        )
      }),
    [categories, search, status],
  )

  const stats = useMemo(
    () => ({
      total: categories.length,
      active: categories.filter((c) => c.isActive).length,
      products: categories.reduce((sum, c) => sum + (c.productCount ?? 0), 0),
    }),
    [categories],
  )

  const hasFilters = searchInput !== '' || status !== 'all'
  const clearFilters = () => {
    setSearchInput('')
    setStatus('all')
  }

  const handleDelete = async (category: Category) => {
    const count = category.productCount ?? 0
    const confirmed = await confirm({
      title: `Delete "${category.name}"?`,
      tone: 'danger',
      confirmLabel: 'Delete category',
      description:
        count > 0 ? (
          <>
            <p>
              This category contains <strong>{count}</strong> product{count === 1 ? '' : 's'}. The server will refuse to delete
              a category that still has products — move or delete those products first.
            </p>
            <p className="mt-2">You can still try; the error will be shown here.</p>
          </>
        ) : (
          <>
            The category <strong>{category.name}</strong> ({category.slug}) will be permanently deleted. This cannot be undone.
          </>
        ),
      onConfirm: async () => {
        setDeletingId(category.id)
        try {
          const response = await fetch(`/api/admin/categories/${category.id}`, { method: 'DELETE' })
          if (!response.ok) throw new Error(await readError(response, 'Failed to delete category'))
        } finally {
          setDeletingId(null)
        }
      },
    })
    if (confirmed) {
      toast.success('Category deleted', `"${category.name}" has been removed.`)
      fetchCategories()
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading categories…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState title="Could not load categories" message={error} onRetry={() => fetchCategories('initial')} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Categories"
        description="Organise your products into categories shown in the storefront."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchCategories()}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={() => setModal({ open: true, category: null })}>
              Add category
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total categories" value={stats.total} icon={FolderTree} color="slate" />
        <StatCard
          label="Active"
          value={stats.active}
          icon={CheckCircle2}
          color="emerald"
          hint={stats.total - stats.active > 0 ? `${stats.total - stats.active} inactive` : 'All categories are live'}
        />
        <StatCard label="Categorised products" value={stats.products} icon={Package} color="blue" />
      </div>

      <Card className="mb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, slug or description…"
              aria-label="Search categories"
              className={`${inputClassName} pl-9`}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            aria-label="Filter by status"
            className={`${inputClassName} sm:w-44`}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {hasFilters && (
            <Button variant="ghost" size="md" icon={X} onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Showing <span className="font-medium text-slate-700">{filtered.length}</span> of{' '}
          <span className="font-medium text-slate-700">{categories.length}</span> categories
        </p>
      </Card>

      <TableWrapper>
        <table className={tableClassName}>
          <thead>
            <tr>
              <th className={thClassName}>Category</th>
              <th className={thClassName}>Slug</th>
              <th className={`${thClassName} text-right`}>Products</th>
              <th className={`${thClassName} text-right`}>Order</th>
              <th className={thClassName}>Status</th>
              <th className={thClassName}>Created</th>
              <th className={`${thClassName} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-0">
                  {hasFilters ? (
                    <EmptyState
                      icon={Search}
                      title="No categories match your filters"
                      description="Try a different search term or clear the filters."
                      action={
                        <Button variant="secondary" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={FolderTree}
                      title="No categories yet"
                      description="Create your first category to start organising products."
                      action={
                        <Button icon={Plus} onClick={() => setModal({ open: true, category: null })}>
                          Add your first category
                        </Button>
                      }
                    />
                  )}
                </td>
              </tr>
            ) : (
              filtered.map((category) => (
                <tr key={category.id} className="transition-colors hover:bg-slate-50">
                  <td className={tdClassName}>
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                        {category.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={category.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{category.name}</p>
                        {category.description && (
                          <p className="max-w-xs truncate text-xs text-slate-500" title={category.description}>
                            {category.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={tdClassName}>
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">{category.slug}</code>
                  </td>
                  <td className={`${tdClassName} text-right`}>
                    <Badge tone={(category.productCount ?? 0) > 0 ? 'blue' : 'slate'}>
                      {category.productCount ?? 0} product{(category.productCount ?? 0) === 1 ? '' : 's'}
                    </Badge>
                  </td>
                  <td className={`${tdClassName} text-right tabular-nums text-slate-500`}>{category.sortOrder}</td>
                  <td className={tdClassName}>
                    <Badge tone={category.isActive ? 'green' : 'slate'}>{category.isActive ? 'Active' : 'Inactive'}</Badge>
                  </td>
                  <td className={`${tdClassName} whitespace-nowrap text-slate-500`}>{formatDate(category.createdAt)}</td>
                  <td className={`${tdClassName} text-right`}>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${category.name}`}
                        title="Edit"
                        onClick={() => setModal({ open: true, category })}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${category.name}`}
                        title="Delete"
                        className="hover:bg-red-50 hover:text-red-600"
                        loading={deletingId === category.id}
                        onClick={() => handleDelete(category)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TableWrapper>

      {modal.open && (
        <CategoryFormModal
          category={modal.category}
          onClose={() => setModal({ open: false, category: null })}
          onSaved={(saved, mode) => {
            setModal({ open: false, category: null })
            toast.success(mode === 'create' ? 'Category created' : 'Category updated', `"${saved.name}" has been saved.`)
            fetchCategories()
          }}
        />
      )}
    </PageContainer>
  )
}

/* ---------------------------------------------------------------------------
 * Create / edit modal
 * ------------------------------------------------------------------------- */

interface FormState {
  name: string
  slug: string
  description: string
  image: string
  isActive: boolean
  sortOrder: string
}

type FormErrors = Partial<Record<keyof FormState, string>>

function CategoryFormModal({
  category,
  onClose,
  onSaved,
}: {
  category: Category | null
  onClose: () => void
  onSaved: (saved: Category, mode: 'create' | 'edit') => void
}) {
  const toast = useToast()
  const isEdit = category !== null
  const [form, setForm] = useState<FormState>(() => ({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    image: category?.image ?? '',
    isActive: category?.isActive ?? true,
    sortOrder: category ? String(category.sortOrder) : '',
  }))
  // Slug follows the name until the user edits the slug by hand.
  const [slugTouched, setSlugTouched] = useState(isEdit)
  const [errors, setErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const handleNameChange = (name: string) => {
    setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugify(name) }))
    setErrors((e) => ({ ...e, name: undefined, slug: undefined }))
  }

  const validate = (): FormErrors => {
    const next: FormErrors = {}
    if (!form.name.trim()) next.name = 'Name is required.'
    if (!form.slug.trim()) next.slug = 'Slug is required.'
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) next.slug = 'Use lowercase letters, numbers and single hyphens only.'
    if (form.sortOrder !== '' && !/^-?\d+$/.test(form.sortOrder)) next.sortOrder = 'Sort order must be a whole number.'
    return next
  }

  const handleUpload = async (file: File) => {
    setUploading(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const response = await fetch('/api/admin/upload', { method: 'POST', body })
      if (!response.ok) throw new Error(await readError(response, 'Upload failed'))
      const data = await response.json()
      if (typeof data?.url !== 'string') throw new Error('Upload did not return a file URL')
      update('image', data.url)
      toast.success('Image uploaded')
    } catch (err) {
      toast.error('Upload failed', err instanceof Error ? err.message : undefined)
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validate()
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim() || undefined,
        image: form.image.trim() || undefined,
        isActive: form.isActive,
        sortOrder: form.sortOrder === '' ? undefined : Number(form.sortOrder),
      }
      const response = await fetch(isEdit ? `/api/admin/categories/${category.id}` : '/api/admin/categories', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await readError(response, 'Failed to save category'))
      const saved: Category = await response.json()
      onSaved(saved, isEdit ? 'edit' : 'create')
    } catch (err) {
      toast.error(isEdit ? 'Could not update category' : 'Could not create category', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  const busy = saving || uploading

  return (
    <Modal
      open
      onClose={onClose}
      locked={busy}
      size="md"
      title={isEdit ? 'Edit category' : 'New category'}
      description={isEdit ? `Update "${category.name}".` : 'Categories group products in the storefront navigation.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={saving} disabled={busy}>
            {isEdit ? 'Save changes' : 'Create category'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <Field label="Name" htmlFor="category-name" required error={errors.name}>
          <input
            id="category-name"
            type="text"
            value={form.name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g. Scrubs, Lab coats"
            className={inputClassName}
            disabled={busy}
            autoFocus
          />
        </Field>

        <Field
          label="Slug"
          htmlFor="category-slug"
          required
          error={errors.slug}
          hint={slugTouched ? 'Used in the storefront URL.' : 'Generated from the name — edit to override.'}
        >
          <input
            id="category-slug"
            type="text"
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true)
              update('slug', e.target.value.toLowerCase())
            }}
            onBlur={() => update('slug', slugify(form.slug))}
            placeholder="e.g. scrubs"
            className={`${inputClassName} font-mono`}
            disabled={busy}
          />
        </Field>

        <Field label="Description" htmlFor="category-description">
          <textarea
            id="category-description"
            rows={3}
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            placeholder="Short description shown on the category page (optional)"
            className={`${inputClassName} resize-none`}
            disabled={busy}
          />
        </Field>

        <Field label="Image" htmlFor="category-image" hint="Paste an image URL or upload a file (JPG, PNG, GIF, WebP up to 5 MB).">
          <div className="flex items-start gap-3">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
              {form.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-6 w-6" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <input
                id="category-image"
                type="url"
                value={form.image}
                onChange={(e) => update('image', e.target.value)}
                placeholder="https://… or /uploads/…"
                className={inputClassName}
                disabled={busy}
              />
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleUpload(file)
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Upload}
                  loading={uploading}
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload image
                </Button>
                {form.image && (
                  <Button variant="ghost" size="sm" icon={X} disabled={busy} onClick={() => update('image', '')}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Sort order" htmlFor="category-sort" error={errors.sortOrder} hint="Lower numbers appear first.">
            <input
              id="category-sort"
              type="number"
              inputMode="numeric"
              step={1}
              value={form.sortOrder}
              onChange={(e) => update('sortOrder', e.target.value)}
              placeholder={isEdit ? '' : 'Auto (last)'}
              className={inputClassName}
              disabled={busy}
            />
          </Field>
          <Field label="Visibility" htmlFor="category-active">
            <label
              htmlFor="category-active"
              className="flex h-10 cursor-pointer items-center gap-3 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
            >
              <input
                id="category-active"
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => update('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                disabled={busy}
              />
              {form.isActive ? 'Active — visible in store' : 'Inactive — hidden'}
            </label>
          </Field>
        </div>
      </form>
    </Modal>
  )
}
