"use client"

import { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Loader2, Image as ImageIcon, X, Check, Upload, AlertCircle } from 'lucide-react'

interface Category {
  id: string
  name: string
  slug: string
  description?: string
  image?: string
}

interface FeaturedCategory {
  id?: string
  categoryId: string
  title?: string
  description?: string
  imageUrl?: string
  isActive: boolean
  sortOrder: number
  category?: Category
}

// Compact inline image uploader for use inside modals
function CompactImageUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) { setError('Images only'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Max 5 MB'); return }
    setError('')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd })
      if (!res.ok) throw new Error()
      const { url } = await res.json()
      onChange(url)
    } catch {
      setError('Upload failed — try again')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded-xl">
          <img src={value} alt="Category" className="w-16 h-16 object-cover rounded-lg flex-shrink-0 border border-slate-200" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-slate-700 truncate">{value.split('/').pop()}</p>
            <p className="text-xs text-emerald-600 mt-0.5 flex items-center gap-1"><Check className="w-3 h-3" /> Uploaded</p>
          </div>
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label className={`flex items-center gap-3 p-3 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
          uploading ? 'border-blue-300 bg-blue-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
        }`}>
          <input
            type="file" accept="image/*" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
            disabled={uploading}
          />
          <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
            {uploading ? <Loader2 className="w-5 h-5 text-blue-500 animate-spin" /> : <Upload className="w-5 h-5 text-slate-400" />}
          </div>
          <div>
            <p className="text-sm font-medium text-slate-600">{uploading ? 'Uploading…' : 'Click to upload image'}</p>
            <p className="text-xs text-slate-400">JPG, PNG, WebP · max 5 MB</p>
          </div>
        </label>
      )}
      {error && (
        <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{error}</p>
      )}
    </div>
  )
}

export default function FeaturedCategories() {
  const [featuredCategories, setFeaturedCategories] = useState<FeaturedCategory[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState<FeaturedCategory | null>(null)

  // Form state
  const [selectedCategoryId, setSelectedCategoryId] = useState('')
  const [customTitle, setCustomTitle] = useState('')
  const [customDescription, setCustomDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [sortOrderInput, setSortOrderInput] = useState(0)
  const [formError, setFormError] = useState('')

  useEffect(() => { fetchData() }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [featuredRes, categoriesRes] = await Promise.all([
        fetch('/api/admin/homepage/featured-categories'),
        fetch('/api/admin/categories'),
      ])
      if (featuredRes.ok) setFeaturedCategories(await featuredRes.json())
      if (categoriesRes.ok) setCategories(await categoriesRes.json())
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const openAdd = () => {
    setEditingCategory(null)
    setSelectedCategoryId('')
    setCustomTitle('')
    setCustomDescription('')
    setImageUrl('')
    setSortOrderInput(featuredCategories.length)
    setFormError('')
    setShowModal(true)
  }

  const openEdit = (cat: FeaturedCategory) => {
    setEditingCategory(cat)
    setSelectedCategoryId(cat.categoryId)
    setCustomTitle(cat.title || '')
    setCustomDescription(cat.description || '')
    setImageUrl(cat.imageUrl || '')
    setSortOrderInput(cat.sortOrder)
    setFormError('')
    setShowModal(true)
  }

  const closeModal = () => { setShowModal(false); setEditingCategory(null) }

  const handleSave = async () => {
    if (!selectedCategoryId) { setFormError('Please select a category'); return }
    setFormError('')
    setSaving(true)
    try {
      const body = {
        categoryId: selectedCategoryId,
        title: customTitle || undefined,
        description: customDescription || undefined,
        imageUrl: imageUrl || undefined,
        isActive: true,
        sortOrder: sortOrderInput,
      }
      const url = editingCategory?.id
        ? `/api/admin/homepage/featured-categories?id=${editingCategory.id}`
        : '/api/admin/homepage/featured-categories'
      const res = await fetch(url, {
        method: editingCategory?.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json()
        setFormError(err.error || 'Failed to save')
        return
      }
      await fetchData()
      closeModal()
    } catch {
      setFormError('Network error — try again')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this featured category?')) return
    try {
      const res = await fetch(`/api/admin/homepage/featured-categories?id=${id}`, { method: 'DELETE' })
      if (res.ok) await fetchData()
    } catch (err) { console.error(err) }
  }

  const toggleActive = async (cat: FeaturedCategory) => {
    try {
      await fetch(`/api/admin/homepage/featured-categories?id=${cat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cat, isActive: !cat.isActive }),
      })
      await fetchData()
    } catch (err) { console.error(err) }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    )
  }

  const selectedCatName = categories.find(c => c.id === editingCategory?.categoryId)?.name

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Featured Categories</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {featuredCategories.length} categor{featuredCategories.length !== 1 ? 'ies' : 'y'} featured on homepage
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {/* Cards grid */}
      {featuredCategories.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed border-slate-200 rounded-2xl">
          <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
            <ImageIcon className="w-7 h-7 text-slate-300" />
          </div>
          <p className="text-sm font-medium text-slate-500">No featured categories yet</p>
          <p className="text-xs text-slate-400 mt-1 mb-4">Add categories to display them on the homepage</p>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />Add Category
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {featuredCategories.map((cat) => (
            <div
              key={cat.id}
              className={`bg-white rounded-2xl border overflow-hidden transition-shadow hover:shadow-md ${
                cat.isActive ? 'border-slate-200' : 'border-slate-100 opacity-60'
              }`}
            >
              <div className="aspect-video bg-slate-100 relative">
                {cat.imageUrl || cat.category?.image ? (
                  <img
                    src={cat.imageUrl || cat.category?.image}
                    alt={cat.title || cat.category?.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ImageIcon className="w-10 h-10 text-slate-300" />
                  </div>
                )}
                {/* Active toggle */}
                <button
                  onClick={() => toggleActive(cat)}
                  className={`absolute top-2 right-2 p-1.5 rounded-lg backdrop-blur-sm transition-colors ${
                    cat.isActive
                      ? 'bg-emerald-100/90 text-emerald-700 hover:bg-emerald-200/90'
                      : 'bg-slate-100/90 text-slate-500 hover:bg-slate-200/90'
                  }`}
                  title={cat.isActive ? 'Active — click to hide' : 'Hidden — click to show'}
                >
                  {cat.isActive ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                </button>
                {/* Order badge */}
                <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/50 text-white text-xs font-medium rounded-lg backdrop-blur-sm">
                  #{cat.sortOrder + 1}
                </div>
              </div>

              <div className="p-4">
                <p className="font-semibold text-slate-800 truncate">{cat.title || cat.category?.name}</p>
                <p className="text-sm text-slate-500 mt-0.5 truncate">
                  {cat.description || cat.category?.description || 'No description'}
                </p>
                <div className="flex items-center justify-end gap-1 mt-3 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => openEdit(cat)}
                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => cat.id && handleDelete(cat.id)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Modal ── */}
      {showModal && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCategory ? 'Edit Featured Category' : 'Add Featured Category'}
              </h3>
              <button
                onClick={closeModal}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Category select */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Category <span className="text-red-500">*</span>
                </label>
                {editingCategory ? (
                  <div className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 font-medium">
                    {selectedCatName}
                    <span className="ml-2 text-xs text-slate-400 font-normal">(cannot change when editing)</span>
                  </div>
                ) : (
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">Choose a category…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {/* Custom title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Custom Title <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Override the category name…"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Custom description */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Description <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  rows={2}
                  placeholder="Short description shown under the category…"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>

              {/* Sort order (edit only) */}
              {editingCategory && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Sort Order</label>
                  <input
                    type="number" min={0}
                    value={sortOrderInput}
                    onChange={(e) => setSortOrderInput(Number(e.target.value))}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <p className="text-xs text-slate-400 mt-1">Lower numbers appear first</p>
                </div>
              )}

              {/* Image upload */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Category Image <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <CompactImageUpload value={imageUrl} onChange={setImageUrl} />
              </div>

              {formError && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {formError}
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 flex-shrink-0">
              <button
                onClick={closeModal}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !selectedCategoryId}
                className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingCategory ? 'Save Changes' : 'Add Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
