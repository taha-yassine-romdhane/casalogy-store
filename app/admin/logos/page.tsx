"use client"

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import {
  ImageIcon,
  Upload,
  Trash2,
  Loader2,
  Plus,
  X,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react'

interface Logo {
  id: string
  name: string
  url: string
  isActive: boolean
  sortOrder: number
  createdAt: string
}

export default function LogosPage() {
  const [logos, setLogos] = useState<Logo[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [logoName, setLogoName] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchLogos()
  }, [])

  const fetchLogos = async () => {
    try {
      setLoading(true)
      const res = await fetch('/api/admin/logos')
      if (res.ok) {
        const data = await res.json()
        setLogos(data.logos || [])
      }
    } catch {
      setError('Failed to load logos')
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile || !logoName.trim()) {
      setError('Please provide a name and select a file.')
      return
    }

    try {
      setUploading(true)
      setError(null)
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('name', logoName.trim())

      const res = await fetch('/api/admin/logos', { method: 'POST', body: formData })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Upload failed')
        return
      }

      setLogos(prev => [...prev, data.logo])
      setSuccess('Logo uploaded successfully')
      setShowUploadForm(false)
      setLogoName('')
      setSelectedFile(null)
      setPreviewUrl(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setTimeout(() => setSuccess(null), 3000)
    } catch {
      setError('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleToggleActive = async (logo: Logo) => {
    try {
      const res = await fetch(`/api/admin/logos/${logo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !logo.isActive }),
      })
      if (res.ok) {
        setLogos(prev => prev.map(l => l.id === logo.id ? { ...l, isActive: !l.isActive } : l))
      }
    } catch {
      setError('Failed to update logo')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/logos/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setLogos(prev => prev.filter(l => l.id !== id))
        setDeleteConfirm(null)
        setSuccess('Logo deleted')
        setTimeout(() => setSuccess(null), 3000)
      }
    } catch {
      setError('Failed to delete logo')
    }
  }

  const resetUploadForm = () => {
    setShowUploadForm(false)
    setLogoName('')
    setSelectedFile(null)
    setPreviewUrl(null)
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Logo Management</h1>
          <p className="text-slate-500 mt-1">
            Upload logos that customers can choose from when personalizing products.
          </p>
        </div>
        <button
          onClick={() => setShowUploadForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Upload Logo
        </button>
      </div>

      {/* Notifications */}
      {success && (
        <div className="flex items-center gap-2 mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg">
          <Check className="w-4 h-4" />
          {success}
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          <span>{error}</span>
          <button onClick={() => setError(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Upload Form Modal */}
      {showUploadForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">Upload New Logo</h2>
              <button onClick={resetUploadForm} className="p-1 hover:bg-slate-100 rounded">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Logo Name</label>
                <input
                  type="text"
                  value={logoName}
                  onChange={e => setLogoName(e.target.value)}
                  placeholder="e.g. Casalogy Logo, Hospital Logo"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Logo File</label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center cursor-pointer hover:border-slate-400 transition-colors"
                >
                  {previewUrl ? (
                    <div className="relative w-32 h-32 mx-auto">
                      <Image src={previewUrl} alt="Preview" fill className="object-contain" />
                    </div>
                  ) : (
                    <>
                      <ImageIcon className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                      <p className="text-sm text-slate-500">Click to select an image</p>
                      <p className="text-xs text-slate-400 mt-1">PNG, JPG, SVG up to 5MB</p>
                    </>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetUploadForm}
                  className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !selectedFile || !logoName.trim()}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Logos Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : logos.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed border-slate-200 rounded-xl">
          <ImageIcon className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-500 mb-2">No logos yet</h3>
          <p className="text-slate-400 text-sm mb-4">Upload logos for customers to use in product personalization.</p>
          <button
            onClick={() => setShowUploadForm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm"
          >
            <Plus className="w-4 h-4" />
            Upload First Logo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {logos.map(logo => (
            <div
              key={logo.id}
              className={`relative bg-white border rounded-xl overflow-hidden group transition-all ${
                logo.isActive ? 'border-slate-200' : 'border-slate-200 opacity-50'
              }`}
            >
              {/* Logo Image */}
              <div className="aspect-square bg-slate-50 flex items-center justify-center p-4">
                <div className="relative w-full h-full">
                  <Image src={logo.url} alt={logo.name} fill className="object-contain" />
                </div>
              </div>

              {/* Name */}
              <div className="p-3 border-t border-slate-100">
                <p className="text-sm font-medium text-slate-700 truncate">{logo.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {logo.isActive ? 'Visible to customers' : 'Hidden'}
                </p>
              </div>

              {/* Actions - show on hover */}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  onClick={() => handleToggleActive(logo)}
                  title={logo.isActive ? 'Hide from customers' : 'Show to customers'}
                  className="p-2 bg-white rounded-lg hover:bg-slate-100 transition-colors"
                >
                  {logo.isActive ? (
                    <EyeOff className="w-4 h-4 text-slate-700" />
                  ) : (
                    <Eye className="w-4 h-4 text-slate-700" />
                  )}
                </button>
                <button
                  onClick={() => setDeleteConfirm(logo.id)}
                  className="p-2 bg-white rounded-lg hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </button>
              </div>

              {/* Inactive badge */}
              {!logo.isActive && (
                <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-slate-700 text-white text-xs rounded">
                  Hidden
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Delete Logo?</h2>
            <p className="text-slate-500 text-sm mb-6">
              This logo will be permanently removed and will no longer appear in the personalization section.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
