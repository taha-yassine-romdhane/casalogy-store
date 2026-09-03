"use client"

import { useMemo, useState } from 'react'
import { Edit, Eye, FileText, Info, Plus, Search, Trash2, X } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageContainer,
  PageHeader,
  TableWrapper,
  inputClassName,
  tableClassName,
  tdClassName,
  thClassName,
  useConfirm,
  useToast,
  type BadgeTone,
} from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * NOTE: This section has no backend yet (no Prisma model, no API route).
 * Everything below is local preview state so the intended UX can be reviewed.
 * ------------------------------------------------------------------------- */

type PageType = 'page' | 'blog' | 'faq'
type PageStatus = 'published' | 'draft' | 'archived'

interface ContentPage {
  id: string
  title: string
  slug: string
  type: PageType
  status: PageStatus
  content: string
  author: string
  updatedAt: string
}

interface PageForm {
  title: string
  slug: string
  type: PageType
  status: PageStatus
  content: string
}

const EMPTY_FORM: PageForm = { title: '', slug: '', type: 'page', status: 'draft', content: '' }

const SAMPLE_PAGES: ContentPage[] = [
  { id: '1', title: 'About Us', slug: 'about', type: 'page', status: 'published', content: '', author: 'Admin', updatedAt: '2024-01-15' },
  { id: '2', title: 'Privacy Policy', slug: 'privacy', type: 'page', status: 'published', content: '', author: 'Admin', updatedAt: '2024-01-10' },
  { id: '3', title: 'Size Guide', slug: 'size-guide', type: 'page', status: 'published', content: '', author: 'Admin', updatedAt: '2024-01-12' },
  { id: '4', title: 'How to choose your scrubs', slug: 'how-to-choose-scrubs', type: 'blog', status: 'draft', content: '', author: 'Admin', updatedAt: '2024-02-02' },
  { id: '5', title: 'Shipping & returns FAQ', slug: 'shipping-faq', type: 'faq', status: 'archived', content: '', author: 'Admin', updatedAt: '2023-12-20' },
]

const STATUS_TONE: Record<PageStatus, BadgeTone> = { published: 'green', draft: 'amber', archived: 'slate' }
const TYPE_TONE: Record<PageType, BadgeTone> = { page: 'blue', blog: 'violet', faq: 'sky' }
const TYPE_LABEL: Record<PageType, string> = { page: 'Page', blog: 'Blog post', faq: 'FAQ' }

const NOT_CONNECTED_TITLE = 'Not connected yet'
const NOT_CONNECTED_DESC = 'This section is not saved to the database yet.'

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function formatDate(value: string) {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function PreviewNotice() {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900" role="status">
      <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
      <div className="text-sm">
        <p className="font-semibold">Preview only — not connected to the database</p>
        <p className="mt-0.5 text-amber-800">
          Content pages have no backend yet. You can explore the form and list, but nothing you change here is saved and it
          will reset when you reload the page.
        </p>
      </div>
    </div>
  )
}

export default function ContentPagesManagement() {
  const toast = useToast()
  const confirm = useConfirm()

  const [pages, setPages] = useState<ContentPage[]>(SAMPLE_PAGES)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | PageStatus>('')
  const [typeFilter, setTypeFilter] = useState<'' | PageType>('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingPage, setEditingPage] = useState<ContentPage | null>(null)
  const [form, setForm] = useState<PageForm>(EMPTY_FORM)
  const [slugTouched, setSlugTouched] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<keyof PageForm, string>>>({})

  const filteredPages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return pages.filter((page) => {
      const matchesSearch = !q || page.title.toLowerCase().includes(q) || page.slug.toLowerCase().includes(q)
      const matchesStatus = !statusFilter || page.status === statusFilter
      const matchesType = !typeFilter || page.type === typeFilter
      return matchesSearch && matchesStatus && matchesType
    })
  }, [pages, searchTerm, statusFilter, typeFilter])

  const hasFilters = Boolean(searchTerm || statusFilter || typeFilter)
  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('')
    setTypeFilter('')
  }

  const openCreate = () => {
    setEditingPage(null)
    setForm(EMPTY_FORM)
    setSlugTouched(false)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (page: ContentPage) => {
    setEditingPage(page)
    setForm({ title: page.title, slug: page.slug, type: page.type, status: page.status, content: page.content })
    setSlugTouched(true)
    setErrors({})
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditingPage(null)
  }

  const updateTitle = (title: string) => {
    setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }))
  }

  const validate = () => {
    const next: typeof errors = {}
    if (!form.title.trim()) next.title = 'Title is required.'
    const slug = form.slug.trim()
    if (!slug) next.slug = 'Slug is required.'
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) next.slug = 'Use lowercase letters, numbers and hyphens only.'
    else if (pages.some((p) => p.slug === slug && p.id !== editingPage?.id)) next.slug = 'Another page already uses this slug.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    // Preview only: update local state so the UX can be reviewed, but nothing is persisted.
    const today = new Date().toISOString().slice(0, 10)
    if (editingPage) {
      setPages((prev) => prev.map((p) => (p.id === editingPage.id ? { ...p, ...form, slug: form.slug.trim(), updatedAt: today } : p)))
    } else {
      setPages((prev) => [
        { id: `local-${Date.now()}`, ...form, slug: form.slug.trim(), author: 'Admin', updatedAt: today },
        ...prev,
      ])
    }
    toast.warning(NOT_CONNECTED_TITLE, NOT_CONNECTED_DESC)
    closeModal()
  }

  const handleDelete = async (page: ContentPage) => {
    const ok = await confirm({
      title: `Delete "${page.title}"?`,
      description: `This would permanently delete the ${TYPE_LABEL[page.type].toLowerCase()} at /${page.slug}. (Preview only: it is removed from this list until you reload.)`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    setPages((prev) => prev.filter((p) => p.id !== page.id))
    toast.warning(NOT_CONNECTED_TITLE, NOT_CONNECTED_DESC)
  }

  return (
    <PageContainer>
      <PageHeader
        title="Content Pages"
        description="Static pages, blog posts and FAQ entries shown on the storefront."
        actions={
          <Button icon={Plus} onClick={openCreate}>
            Add page
          </Button>
        }
      />

      <PreviewNotice />

      {/* Toolbar */}
      <Card className="mb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by title or slug…"
              aria-label="Search pages"
              className={`${inputClassName} pl-9`}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | PageStatus)}
              aria-label="Filter by status"
              className={`${inputClassName} w-auto min-w-[10rem]`}
            >
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as '' | PageType)}
              aria-label="Filter by type"
              className={`${inputClassName} w-auto min-w-[10rem]`}
            >
              <option value="">All types</option>
              <option value="page">Pages</option>
              <option value="blog">Blog posts</option>
              <option value="faq">FAQ</option>
            </select>
            {hasFilters && (
              <Button variant="ghost" icon={X} onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing <span className="font-medium text-slate-700">{filteredPages.length}</span> of{' '}
          <span className="font-medium text-slate-700">{pages.length}</span> pages
        </p>
      </Card>

      {/* Table */}
      <TableWrapper>
        <table className={tableClassName}>
          <thead>
            <tr>
              <th className={thClassName}>Page</th>
              <th className={thClassName}>Type</th>
              <th className={thClassName}>Status</th>
              <th className={thClassName}>Author</th>
              <th className={thClassName}>Last updated</th>
              <th className={`${thClassName} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredPages.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-0">
                  <EmptyState
                    icon={FileText}
                    title={hasFilters ? 'No pages match your filters' : 'No content pages yet'}
                    description={
                      hasFilters ? 'Try a different search or clear the filters.' : 'Create your first page, blog post or FAQ entry.'
                    }
                    action={
                      hasFilters ? (
                        <Button variant="secondary" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button icon={Plus} onClick={openCreate}>
                          Add your first page
                        </Button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredPages.map((page) => (
                <tr key={page.id} className="hover:bg-slate-50">
                  <td className={tdClassName}>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{page.title}</p>
                        <p className="truncate text-xs text-slate-500">/{page.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tdClassName}>
                    <Badge tone={TYPE_TONE[page.type]}>{TYPE_LABEL[page.type]}</Badge>
                  </td>
                  <td className={tdClassName}>
                    <Badge tone={STATUS_TONE[page.status]} className="capitalize">
                      {page.status}
                    </Badge>
                  </td>
                  <td className={tdClassName}>{page.author}</td>
                  <td className={`${tdClassName} whitespace-nowrap`}>{formatDate(page.updatedAt)}</td>
                  <td className={`${tdClassName} text-right`}>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Preview ${page.title}`}
                        title="Preview (not available yet)"
                        onClick={() => toast.info('Preview not available', 'Storefront rendering for content pages is not built yet.')}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" aria-label={`Edit ${page.title}`} onClick={() => openEdit(page)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${page.title}`}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => handleDelete(page)}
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

      {/* Editor modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingPage ? 'Edit page' : 'New page'}
        description={editingPage ? `Editing /${editingPage.slug}` : 'Create a static page, blog post or FAQ entry.'}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="content-page-form">
              {editingPage ? 'Save changes' : 'Create page'}
            </Button>
          </div>
        }
      >
        <form id="content-page-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field label="Title" htmlFor="cp-title" required error={errors.title}>
            <input
              id="cp-title"
              type="text"
              value={form.title}
              onChange={(e) => updateTitle(e.target.value)}
              placeholder="e.g. About Us"
              className={inputClassName}
            />
          </Field>

          <Field label="Slug" htmlFor="cp-slug" required error={errors.slug} hint="Used in the URL. Lowercase letters, numbers and hyphens.">
            <div className="flex">
              <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-slate-500">
                /
              </span>
              <input
                id="cp-slug"
                type="text"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true)
                  setForm((f) => ({ ...f, slug: e.target.value }))
                }}
                placeholder="about-us"
                className={`${inputClassName} rounded-l-none`}
              />
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="cp-type">
              <select
                id="cp-type"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PageType }))}
                className={inputClassName}
              >
                <option value="page">Page</option>
                <option value="blog">Blog post</option>
                <option value="faq">FAQ</option>
              </select>
            </Field>
            <Field label="Status" htmlFor="cp-status">
              <select
                id="cp-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PageStatus }))}
                className={inputClassName}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
          </div>

          <Field label="Content" htmlFor="cp-content" hint="Plain text / Markdown. A rich-text editor can be added once the backend exists.">
            <textarea
              id="cp-content"
              rows={10}
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="Write the page content…"
              className={`${inputClassName} resize-y font-mono text-xs leading-relaxed`}
            />
          </Field>
        </form>
      </Modal>
    </PageContainer>
  )
}
