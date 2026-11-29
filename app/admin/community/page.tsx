"use client"

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import {
  Plus, Trash2, Edit, Eye, EyeOff, ChevronUp, ChevronDown,
  Loader2, X, Check, Image as ImageIcon, Calendar, Type,
  Megaphone, LayoutTemplate, Star,
} from 'lucide-react'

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

const TYPE_META: Record<SectionType, { label: string; icon: React.ReactNode; color: string }> = {
  HERO:      { label: 'Hero Banner',  icon: <LayoutTemplate className="w-4 h-4" />, color: 'bg-blue-100 text-blue-700' },
  EVENT:     { label: 'Event',        icon: <Calendar className="w-4 h-4" />,       color: 'bg-orange-100 text-orange-700' },
  GALLERY:   { label: 'Photo Gallery',icon: <ImageIcon className="w-4 h-4" />,      color: 'bg-purple-100 text-purple-700' },
  TEXT:      { label: 'Text Section', icon: <Type className="w-4 h-4" />,           color: 'bg-gray-100 text-gray-700' },
  HIGHLIGHT: { label: 'Highlight',    icon: <Star className="w-4 h-4" />,           color: 'bg-green-100 text-green-700' },
}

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

export default function CommunityAdminPage() {
  const [sections, setSections] = useState<CommunitySection[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [galleryFiles, setGalleryFiles] = useState<File[]>([])
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([])
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  useEffect(() => { fetchSections() }, [])

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 3000)
  }

  const fetchSections = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/community')
      if (res.ok) setSections((await res.json()).sections || [])
    } catch { showToast('Failed to load sections', false) }
    finally { setLoading(false) }
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setImageFile(null)
    setImagePreview(null)
    setGalleryFiles([])
    setGalleryPreviews([])
    setShowForm(true)
  }

  const openEdit = (s: CommunitySection) => {
    setEditingId(s.id)
    setForm({
      type: s.type,
      title: s.title,
      subtitle: s.subtitle || '',
      description: s.description || '',
      eventDate: s.eventDate ? s.eventDate.split('T')[0] : '',
      eventLocation: s.eventLocation || '',
      buttonText: s.buttonText || '',
      buttonLink: s.buttonLink || '',
    })
    setImagePreview(s.imageUrl || null)
    setImageFile(null)
    setGalleryPreviews(s.imageUrls || [])
    setGalleryFiles([])
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setImageFile(null)
    setImagePreview(null)
    setGalleryFiles([])
    setGalleryPreviews([])
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setGalleryFiles(files)
    setGalleryPreviews(files.map(f => URL.createObjectURL(f)))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return showToast('Title is required', false)
    setSaving(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v) })
      if (imageFile) fd.append('image', imageFile)
      galleryFiles.forEach(f => fd.append('gallery', f))

      const url = editingId ? `/api/admin/community/${editingId}` : '/api/admin/community'
      const method = editingId ? 'PATCH' : 'POST'
      const res = await fetch(url, { method, body: fd })
      if (!res.ok) throw new Error()
      showToast(editingId ? 'Section updated' : 'Section created')
      closeForm()
      await fetchSections()
    } catch { showToast('Failed to save section', false) }
    finally { setSaving(false) }
  }

  const handleToggleActive = async (s: CommunitySection) => {
    try {
      await fetch(`/api/admin/community/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !s.isActive }),
      })
      setSections(prev => prev.map(x => x.id === s.id ? { ...x, isActive: !x.isActive } : x))
    } catch { showToast('Failed to update', false) }
  }

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/admin/community/${id}`, { method: 'DELETE' })
      setSections(prev => prev.filter(x => x.id !== id))
      setDeleteConfirm(null)
      showToast('Section deleted')
    } catch { showToast('Failed to delete', false) }
  }

  const handleReorder = async (id: string, dir: 'up' | 'down') => {
    const idx = sections.findIndex(s => s.id === id)
    if ((dir === 'up' && idx === 0) || (dir === 'down' && idx === sections.length - 1)) return

    const newSections = [...sections]
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1
    ;[newSections[idx], newSections[swapIdx]] = [newSections[swapIdx], newSections[idx]]

    // Reassign sortOrder
    const updated = newSections.map((s, i) => ({ ...s, sortOrder: i }))
    setSections(updated)

    await Promise.all(
      updated.map(s =>
        fetch(`/api/admin/community/${s.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sortOrder: s.sortOrder }),
        })
      )
    )
  }

  const needsImage = ['HERO', 'EVENT', 'HIGHLIGHT'].includes(form.type)
  const isGallery = form.type === 'GALLERY'
  const isEvent = form.type === 'EVENT'

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white text-sm transition-all ${toast.ok ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.ok ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Community Page</h1>
          <p className="text-slate-500 mt-1">Manage sections, events and photos shown on the community page.</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Section
        </button>
      </div>

      {/* Sections list */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-slate-400" /></div>
      ) : sections.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed border-slate-200 rounded-xl">
          <Megaphone className="w-14 h-14 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-500 mb-2">No sections yet</h3>
          <p className="text-slate-400 text-sm mb-4">Start building your community page by adding a section.</p>
          <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm">
            <Plus className="w-4 h-4" /> Add First Section
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sections.map((s, idx) => {
            const meta = TYPE_META[s.type]
            return (
              <div key={s.id} className={`bg-white border rounded-xl p-4 flex items-center gap-4 transition-all ${!s.isActive ? 'opacity-50' : ''}`}>
                {/* Thumbnail */}
                <div className="w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                  {s.imageUrl ? (
                    <div className="relative w-full h-full">
                      <Image src={s.imageUrl} alt={s.title} fill className="object-cover" />
                    </div>
                  ) : s.imageUrls?.[0] ? (
                    <div className="relative w-full h-full">
                      <Image src={s.imageUrls[0]} alt={s.title} fill className="object-cover" />
                    </div>
                  ) : (
                    <span className="text-slate-400">{meta.icon}</span>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${meta.color}`}>
                      {meta.icon} {meta.label}
                    </span>
                    {!s.isActive && <span className="text-xs text-slate-400">Hidden</span>}
                  </div>
                  <p className="font-semibold text-slate-800 truncate">{s.title}</p>
                  {s.subtitle && <p className="text-sm text-slate-500 truncate">{s.subtitle}</p>}
                  {s.eventDate && (
                    <p className="text-xs text-orange-600 mt-0.5">
                      {new Date(s.eventDate).toLocaleDateString('en-US', { dateStyle: 'medium' })}
                      {s.eventLocation && ` · ${s.eventLocation}`}
                    </p>
                  )}
                  {isGallery && s.imageUrls && (
                    <p className="text-xs text-slate-400">{s.imageUrls.length} photo{s.imageUrls.length !== 1 ? 's' : ''}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => handleReorder(s.id, 'up')} disabled={idx === 0} className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 transition-colors">
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  </button>
                  <button onClick={() => handleReorder(s.id, 'down')} disabled={idx === sections.length - 1} className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 transition-colors">
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  </button>
                  <button onClick={() => handleToggleActive(s)} className="p-1.5 rounded hover:bg-slate-100 transition-colors" title={s.isActive ? 'Hide' : 'Show'}>
                    {s.isActive ? <Eye className="w-4 h-4 text-slate-500" /> : <EyeOff className="w-4 h-4 text-slate-400" />}
                  </button>
                  <button onClick={() => openEdit(s)} className="p-1.5 rounded hover:bg-blue-50 transition-colors">
                    <Edit className="w-4 h-4 text-blue-600" />
                  </button>
                  <button onClick={() => setDeleteConfirm(s.id)} className="p-1.5 rounded hover:bg-red-50 transition-colors">
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingId ? 'Edit Section' : 'Add Section'}
              </h2>
              <button onClick={closeForm} className="p-1 hover:bg-slate-100 rounded"><X className="w-5 h-5 text-slate-500" /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Section Type */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Section Type</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(Object.keys(TYPE_META) as SectionType[]).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, type: t }))}
                      className={`flex flex-col items-center gap-1 px-2 py-3 rounded-lg border-2 text-xs font-medium transition-all ${
                        form.type === t ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {TYPE_META[t].icon}
                      {TYPE_META[t].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Title *</label>
                <input
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="Section title"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                />
              </div>

              {/* Subtitle */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Subtitle</label>
                <input
                  value={form.subtitle}
                  onChange={e => setForm(f => ({ ...f, subtitle: e.target.value }))}
                  placeholder="Short subtitle or tagline"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                />
              </div>

              {/* Description */}
              {form.type !== 'HERO' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Full description or body text"
                    rows={3}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm resize-none"
                  />
                </div>
              )}

              {/* Event-specific fields */}
              {isEvent && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Event Date</label>
                    <input
                      type="date"
                      value={form.eventDate}
                      onChange={e => setForm(f => ({ ...f, eventDate: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                    <input
                      value={form.eventLocation}
                      onChange={e => setForm(f => ({ ...f, eventLocation: e.target.value }))}
                      placeholder="e.g. Tunis, Tunisia"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Button */}
              {['HERO', 'EVENT', 'HIGHLIGHT'].includes(form.type) && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Button Text</label>
                    <input
                      value={form.buttonText}
                      onChange={e => setForm(f => ({ ...f, buttonText: e.target.value }))}
                      placeholder="e.g. Learn More"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Button Link</label>
                    <input
                      value={form.buttonLink}
                      onChange={e => setForm(f => ({ ...f, buttonLink: e.target.value }))}
                      placeholder="e.g. /products"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Single image upload */}
              {needsImage && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {form.type === 'HERO' ? 'Background Image' : 'Cover Image'}
                  </label>
                  <div
                    onClick={() => imageRef.current?.click()}
                    className="border-2 border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:border-slate-400 transition-colors text-center"
                  >
                    {imagePreview ? (
                      <div className="relative h-40 rounded-lg overflow-hidden">
                        <Image src={imagePreview} alt="Preview" fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="py-6">
                        <ImageIcon className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="text-sm text-slate-500">Click to upload image</p>
                      </div>
                    )}
                  </div>
                  <input ref={imageRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                </div>
              )}

              {/* Gallery upload */}
              {isGallery && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Photos</label>
                  <div
                    onClick={() => galleryRef.current?.click()}
                    className="border-2 border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:border-slate-400 transition-colors"
                  >
                    {galleryPreviews.length > 0 ? (
                      <div className="grid grid-cols-4 gap-2">
                        {galleryPreviews.map((src, i) => (
                          <div key={i} className="relative aspect-square rounded-lg overflow-hidden">
                            <Image src={src} alt={`Photo ${i + 1}`} fill className="object-cover" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <ImageIcon className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="text-sm text-slate-500">Click to select multiple photos</p>
                      </div>
                    )}
                  </div>
                  <input ref={galleryRef} type="file" accept="image/*" multiple onChange={handleGalleryChange} className="hidden" />
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeForm} className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 text-sm">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 text-sm disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Delete Section?</h2>
            <p className="text-slate-500 text-sm mb-6">This section will be permanently removed from the community page.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm">Cancel</button>
              <button onClick={() => handleDelete(deleteConfirm)} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
