"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Boxes, Edit, Package, Plus, Search, Trash2, X } from 'lucide-react'
import { MedicalProductForm } from '@/components/admin/medical-product-form'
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
  Pagination,
  StatCard,
  TableWrapper,
  inputClassName,
  tableClassName,
  tdClassName,
  thClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (shapes returned by /api/admin/products)
 * ------------------------------------------------------------------------- */

interface ProductListItem {
  id: string
  name: string
  sku: string
  price: string | number
  comparePrice?: string | number | null
  costPrice?: string | number | null
  dropAt?: string | null
  isPreOrder?: boolean
  category: { name: string }
  colors?: {
    images?: { url: string; isMain: boolean }[]
  }[]
  isActive: boolean
  isFeatured: boolean
  totalStock: number
  variantCount: number
  createdAt: string
}

/** Full product returned by GET /api/admin/products/[id]. */
interface ProductDetail {
  id: string
  name: string
  sku: string
  description: string | null
  shortDescription: string | null
  price: string | number
  comparePrice: string | number | null
  costPrice?: string | number | null
  dropAt?: string | null
  isPreOrder?: boolean
  categoryId: string
  fabricType: string | null
  gender: string | null
  pocketCount: number | null
  isActive: boolean
  isFeatured: boolean
  metaTitle: string | null
  metaDescription: string | null
  colors: Array<{
    id: string
    colorId: string | null
    colorName: string
    colorCode: string
    pantoneCode: string | null
    sortOrder: number
    images: Array<{ id: string; url: string; isMain: boolean; sortOrder: number }>
    variants: Array<{
      id: string
      sizeId: string
      sku: string
      barcode: string | null
      price: string | number | null
      quantity: number
      size: { id: string; name: string; label: string }
    }>
  }>
}

interface Category {
  id: string
  name: string
  slug: string
}

interface Color {
  id: string
  name: string
  hexCode: string
  pantoneCode?: string | null
}

interface Size {
  id: string
  name: string
  label: string
  category: string
  isActive?: boolean
}

interface PaginationInfo {
  page: number
  limit: number
  total: number
  pages: number
}

interface DeleteWarning {
  productId: string
  productName: string
  relations: { orderItems: number; cartItems: number; reviews: number; variants: number }
}

const PAGE_SIZE = 10
const LOW_STOCK_THRESHOLD = 5

const toNumber = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return 0
  const n = typeof value === 'number' ? value : parseFloat(String(value))
  return Number.isFinite(n) ? n : 0
}

const formatPrice = (value: string | number | null | undefined) => `${toNumber(value).toFixed(2)} TND`

const getMainImageUrl = (product: ProductListItem): string | null => {
  if (!product.colors || product.colors.length === 0) return null
  for (const color of product.colors) {
    const main = color.images?.find((img) => img.isMain)
    if (main) return main.url
  }
  for (const color of product.colors) {
    if (color.images && color.images.length > 0) return color.images[0].url
  }
  return null
}

/** Throws an Error carrying the API error body (so the form can show field-level info). */
async function readJsonOrThrow(response: Response, fallback: string) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data?.error || fallback) as Error & { response?: unknown }
    error.response = data
    throw error
  }
  return data
}

/** Builds the full PUT payload from a product detail (the API syncs colours, variants and images to match it). */
function buildUpdatePayload(product: ProductDetail, quantities?: Record<string, number>) {
  return {
    name: product.name,
    sku: product.sku,
    description: product.description ?? '',
    shortDescription: product.shortDescription ?? '',
    price: toNumber(product.price),
    comparePrice: product.comparePrice !== null && product.comparePrice !== undefined ? toNumber(product.comparePrice) : null,
    costPrice: product.costPrice !== null && product.costPrice !== undefined ? toNumber(product.costPrice) : null,
    dropAt: product.dropAt ?? null,
    isPreOrder: Boolean(product.isPreOrder),
    categoryId: product.categoryId,
    fabricType: product.fabricType,
    gender: product.gender ?? 'unisex',
    pocketCount: product.pocketCount,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    metaTitle: product.metaTitle ?? '',
    metaDescription: product.metaDescription ?? '',
    colors: product.colors.map((color, index) => ({
      colorName: color.colorName,
      colorCode: color.colorCode,
      pantoneCode: color.pantoneCode,
      sortOrder: color.sortOrder ?? index,
      images: color.images.map((image, imageIndex) => ({
        url: image.url,
        isMain: image.isMain,
        order: image.sortOrder ?? imageIndex,
      })),
    })),
    variants: product.colors.flatMap((color) =>
      color.variants.map((variant) => ({
        colorId: color.id,
        colorName: color.colorName,
        sizeId: variant.sizeId,
        sizeName: variant.size?.name,
        quantity: quantities?.[variant.id] ?? variant.quantity,
        loadedQuantity: variant.quantity,
        price: variant.price !== null && variant.price !== undefined ? toNumber(variant.price) : null,
        barcode: variant.barcode,
        sku: variant.sku,
      })),
    ),
  }
}

/* ---------------------------------------------------------------------------
 * Quick stock modal
 * ------------------------------------------------------------------------- */

function QuickStockModal({
  product,
  onClose,
  onSaved,
}: {
  product: ProductDetail
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    product.colors.forEach((color) => color.variants.forEach((v) => (initial[v.id] = String(v.quantity))))
    return initial
  })
  const [saving, setSaving] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const variantCount = product.colors.reduce((sum, c) => sum + c.variants.length, 0)

  const errors = useMemo(() => {
    const result: Record<string, string> = {}
    Object.entries(values).forEach(([id, raw]) => {
      if (raw.trim() === '') result[id] = 'Required'
      else if (!/^\d+$/.test(raw.trim())) result[id] = 'Whole number, 0 or more'
    })
    return result
  }, [values])

  const hasErrors = Object.keys(errors).length > 0
  const total = Object.values(values).reduce((sum, raw) => sum + (/^\d+$/.test(raw.trim()) ? parseInt(raw, 10) : 0), 0)

  const handleSave = async () => {
    setSubmitted(true)
    if (hasErrors) {
      toast.error('Please fix the highlighted quantities')
      return
    }
    const quantities: Record<string, number> = {}
    Object.entries(values).forEach(([id, raw]) => (quantities[id] = parseInt(raw, 10)))

    setSaving(true)
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildUpdatePayload(product, quantities)),
      })
      await readJsonOrThrow(response, 'Failed to update stock')
      toast.success('Stock updated', `${product.name} now has ${total} unit${total === 1 ? '' : 's'} in stock.`)
      onSaved()
    } catch (error) {
      toast.error('Could not update stock', error instanceof Error ? error.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      locked={saving}
      title="Update stock"
      description={`${product.name} · ${product.sku}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} loading={saving} disabled={saving || variantCount === 0}>
            Save stock
          </Button>
        </>
      }
    >
      {variantCount === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No variants yet"
          description="Open the full product editor to add colours and sizes before setting stock."
        />
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-muted">
            Enter the quantity on hand for each colour and size. Total:{' '}
            <span className="font-medium text-ink">{total}</span> units.
          </p>
          {product.colors.map((color) => (
            <div key={color.id}>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-4 w-4 rounded-full border border-field" style={{ backgroundColor: color.colorCode }} />
                <span className="text-sm font-semibold text-ink">{color.colorName}</span>
              </div>
              {color.variants.length === 0 ? (
                <p className="text-xs text-muted">No sizes for this colour.</p>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                  {color.variants.map((variant) => {
                    const error = submitted ? errors[variant.id] : undefined
                    return (
                      <Field
                        key={variant.id}
                        label={variant.size?.name ?? 'Size'}
                        htmlFor={`qty-${variant.id}`}
                        error={error}
                        className="rounded-lg border border-line bg-[#f6f7f4] p-2 [&>label]:mb-1 [&>label]:text-center [&>label]:text-xs"
                      >
                        <input
                          id={`qty-${variant.id}`}
                          type="number"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          value={values[variant.id] ?? ''}
                          onChange={(e) => setValues((prev) => ({ ...prev, [variant.id]: e.target.value }))}
                          onFocus={(e) => e.target.select()}
                          className={cn(inputClassName, 'px-2 py-1.5 text-center', error && 'border-red-400')}
                        />
                      </Field>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function ProductsPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [products, setProducts] = useState<ProductListItem[]>([])
  const [pagination, setPagination] = useState<PaginationInfo>({ page: 1, limit: PAGE_SIZE, total: 0, pages: 1 })
  const [categories, setCategories] = useState<Category[]>([])
  const [availableColors, setAvailableColors] = useState<Color[]>([])
  const [availableSizes, setAvailableSizes] = useState<Size[]>([])
  const [counts, setCounts] = useState<{ total: number; active: number } | null>(null)

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [attentionFilter, setAttentionFilter] = useState('')
  const [page, setPage] = useState(1)

  const [showAddModal, setShowAddModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductDetail | null>(null)
  const [stockProduct, setStockProduct] = useState<ProductDetail | null>(null)
  const [busyProductId, setBusyProductId] = useState<string | null>(null)
  const [deleteWarning, setDeleteWarning] = useState<DeleteWarning | null>(null)
  const [deletingEverything, setDeletingEverything] = useState(false)

  const hasLoadedOnce = useRef(false)

  // Debounce free-text search (300 ms) and reset to page 1
  useEffect(() => {
    const handle = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(handle)
  }, [searchInput])

  const fetchProducts = useCallback(async () => {
    if (hasLoadedOnce.current) setRefreshing(true)
    else setLoading(true)
    setLoadError(null)
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
      if (search) params.set('search', search)
      if (selectedCategory) params.set('category', selectedCategory)
      if (statusFilter) params.set('isActive', statusFilter)
      if (attentionFilter) params.set('attention', attentionFilter)

      const response = await fetch(`/api/admin/products?${params}`, { cache: 'no-store' })
      const data = await readJsonOrThrow(response, 'Failed to load products')
      setProducts(data.products ?? [])
      setPagination(data.pagination ?? { page, limit: PAGE_SIZE, total: 0, pages: 1 })
      hasLoadedOnce.current = true
    } catch (error) {
      console.error('Failed to fetch products:', error)
      setLoadError(error instanceof Error ? error.message : 'Failed to load products')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [page, search, selectedCategory, statusFilter, attentionFilter])

  const fetchCounts = useCallback(async () => {
    try {
      const [allRes, activeRes] = await Promise.all([
        fetch('/api/admin/products?limit=1', { cache: 'no-store' }),
        fetch('/api/admin/products?limit=1&isActive=true', { cache: 'no-store' }),
      ])
      if (!allRes.ok || !activeRes.ok) return
      const [all, active] = await Promise.all([allRes.json(), activeRes.json()])
      setCounts({ total: all.pagination?.total ?? 0, active: active.pagination?.total ?? 0 })
    } catch (error) {
      console.error('Failed to fetch product counts:', error)
    }
  }, [])

  const fetchLookups = useCallback(async () => {
    try {
      const [categoriesRes, colorsRes, sizesRes] = await Promise.all([
        fetch('/api/admin/categories'),
        fetch('/api/admin/colors'),
        fetch('/api/admin/sizes'),
      ])
      if (categoriesRes.ok) {
        const data = await categoriesRes.json()
        setCategories(Array.isArray(data) ? data : [])
      } else {
        toast.error('Could not load categories')
      }
      if (colorsRes.ok) {
        const data = await colorsRes.json()
        setAvailableColors(
          (Array.isArray(data) ? data : [])
            .filter((color: any) => color.isActive !== false)
            .map((color: any) => ({ id: color.id, name: color.name, hexCode: color.hexCode, pantoneCode: color.pantoneCode })),
        )
      } else {
        toast.error('Could not load colours')
      }
      if (sizesRes.ok) {
        const data = await sizesRes.json()
        setAvailableSizes((Array.isArray(data) ? data : []).filter((size: any) => size.isActive !== false))
      } else {
        toast.error('Could not load sizes')
      }
    } catch (error) {
      console.error('Failed to fetch lookups:', error)
      toast.error('Could not load categories, colours or sizes')
    }
  }, [toast])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  useEffect(() => {
    fetchLookups()
    fetchCounts()
  }, [fetchLookups, fetchCounts])

  const refreshAll = useCallback(() => {
    fetchProducts()
    fetchCounts()
  }, [fetchProducts, fetchCounts])

  /* ----- Create / update ----- */

  const handleProductSubmit = async (data: unknown) => {
    const response = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    const created = await readJsonOrThrow(response, 'Failed to create product')
    setShowAddModal(false)
    toast.success('Product created', created?.name ? `${created.name} has been added.` : undefined)
    refreshAll()
  }

  const handleProductUpdate = async (data: unknown) => {
    if (!editingProduct) return
    const response = await fetch(`/api/admin/products/${editingProduct.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    const updated = await readJsonOrThrow(response, 'Failed to update product')
    setEditingProduct(null)
    toast.success('Product updated', updated?.name ? `${updated.name} has been saved.` : undefined)
    refreshAll()
  }

  const loadProductDetail = async (productId: string): Promise<ProductDetail | null> => {
    setBusyProductId(productId)
    try {
      const response = await fetch(`/api/admin/products/${productId}`, { cache: 'no-store' })
      return (await readJsonOrThrow(response, 'Failed to load product details')) as ProductDetail
    } catch (error) {
      toast.error('Could not load product', error instanceof Error ? error.message : undefined)
      return null
    } finally {
      setBusyProductId(null)
    }
  }

  const handleEditProduct = async (product: ProductListItem) => {
    const detail = await loadProductDetail(product.id)
    if (detail) setEditingProduct(detail)
  }

  const handleQuickStock = async (product: ProductListItem) => {
    const detail = await loadProductDetail(product.id)
    if (detail) setStockProduct(detail)
  }

  /* ----- Delete ----- */

  const handleDelete = async (product: ProductListItem) => {
    const result: { warning: DeleteWarning | null } = { warning: null }
    const confirmed = await confirm({
      title: `Delete "${product.name}"?`,
      description:
        'The product, its colours, images and size variants will be permanently deleted. This cannot be undone.',
      confirmLabel: 'Delete product',
      tone: 'danger',
      onConfirm: async () => {
        const response = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' })
        const data = await readJsonOrThrow(response, 'Failed to delete product')
        if (data.warning) {
          result.warning = { productId: product.id, productName: data.productName ?? product.name, relations: data.relations }
          return
        }
        if (!data.success) throw new Error(data.error || 'Failed to delete product')
      },
    })
    if (!confirmed) return
    if (result.warning) {
      setDeleteWarning(result.warning)
      return
    }
    toast.success('Product deleted', `${product.name} has been removed.`)
    refreshAll()
  }

  const handleConfirmCascadeDelete = async () => {
    if (!deleteWarning) return
    setDeletingEverything(true)
    try {
      const response = await fetch(`/api/admin/products/${deleteWarning.productId}?confirm=true`, { method: 'DELETE' })
      const data = await readJsonOrThrow(response, 'Failed to delete product')
      if (!data.success) throw new Error(data.error || 'Failed to delete product')
      toast.success('Product deleted', `${deleteWarning.productName} and its related data have been removed.`)
      setDeleteWarning(null)
      refreshAll()
    } catch (error) {
      toast.error('Could not delete product', error instanceof Error ? error.message : undefined)
    } finally {
      setDeletingEverything(false)
    }
  }

  /* ----- Derived ----- */

  const hasActiveFilters = Boolean(searchInput || selectedCategory || statusFilter || attentionFilter)

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setSelectedCategory('')
    setStatusFilter('')
    setAttentionFilter('')
    setPage(1)
  }

  const stockBadge = (stock: number) => {
    if (stock <= 0) return <Badge tone="red">Out of stock</Badge>
    if (stock <= LOW_STOCK_THRESHOLD) return <Badge tone="amber">Low · {stock}</Badge>
    return <Badge tone="green">{stock} in stock</Badge>
  }

  const lowStockOnPage = products.filter((p) => p.totalStock <= LOW_STOCK_THRESHOLD).length

  /* ----- Render ----- */

  return (
    <PageContainer>
      <PageHeader
        title="Products"
        description="Manage your medical wear catalogue, images, variants and stock."
        actions={
          <Button icon={Plus} onClick={() => setShowAddModal(true)}>
            Add product
          </Button>
        }
      />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total products" value={counts ? counts.total : '—'} icon={Package} color="slate" />
        <StatCard
          label="Active"
          value={counts ? counts.active : '—'}
          hint={counts ? `${counts.total - counts.active} inactive` : undefined}
          icon={Package}
          color="emerald"
          onClick={() => {
            setStatusFilter('true')
            setPage(1)
          }}
        />
        <StatCard
          label="Low stock on this page"
          value={loading ? '—' : lowStockOnPage}
          hint={`${LOW_STOCK_THRESHOLD} units or fewer`}
          icon={AlertTriangle}
          color={lowStockOnPage > 0 ? 'amber' : 'slate'}
        />
      </div>

      {/* Filters */}
      <Card className="mb-6" padded={false}>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              aria-label="Search products"
              placeholder="Search by name, SKU or description…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className={cn(inputClassName, 'pl-9')}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value)
                setPage(1)
              }}
              className={cn(inputClassName, 'w-auto min-w-[10rem]')}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              className={cn(inputClassName, 'w-auto min-w-[8rem]')}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            <select
              aria-label="Show products that need attention"
              value={attentionFilter}
              onChange={(e) => {
                setAttentionFilter(e.target.value)
                setPage(1)
              }}
              className={cn(inputClassName, 'w-auto min-w-[10rem]')}
            >
              <option value="">Everything</option>
              <option value="out-of-stock">Out of stock</option>
              <option value="no-cost">No cost set</option>
              <option value="pre-order">Pre-order</option>
              <option value="drop">Upcoming drop</option>
            </select>
            {hasActiveFilters && (
              <Button variant="ghost" icon={X} onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-muted">
          <span>
            {loading
              ? 'Loading…'
              : `${pagination.total} product${pagination.total === 1 ? '' : 's'}${hasActiveFilters ? ' match your filters' : ''}`}
          </span>
          {refreshing && <span className="text-subtle">Refreshing…</span>}
        </div>
      </Card>

      {/* Table */}
      {loading ? (
        <LoadingState label="Loading products…" />
      ) : loadError ? (
        <ErrorState title="Could not load products" message={loadError} onRetry={fetchProducts} />
      ) : (
        <TableWrapper>
          <table className={tableClassName}>
            <thead>
              <tr>
                <th className={thClassName}>Product</th>
                <th className={thClassName}>SKU</th>
                <th className={thClassName}>Category</th>
                <th className={thClassName}>Price</th>
                <th className={thClassName}>Stock</th>
                <th className={thClassName}>Status</th>
                <th className={cn(thClassName, 'text-right')}>Actions</th>
              </tr>
            </thead>
            <tbody className={cn('divide-y divide-line bg-white', refreshing && 'opacity-60')}>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Package}
                      title={hasActiveFilters ? 'No products match your filters' : 'No products yet'}
                      description={
                        hasActiveFilters
                          ? 'Try a different search term or clear the filters.'
                          : 'Add your first product to start selling.'
                      }
                      action={
                        hasActiveFilters ? (
                          <Button variant="secondary" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        ) : (
                          <Button icon={Plus} onClick={() => setShowAddModal(true)}>
                            Add your first product
                          </Button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const imageUrl = getMainImageUrl(product)
                  const busy = busyProductId === product.id
                  return (
                    <tr key={product.id} className="hover:bg-[#f6f7f4]">
                      <td className={tdClassName}>
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-mist">
                            {imageUrl ? (
                              <img src={imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <Package className="h-5 w-5 text-subtle" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[16rem] truncate font-medium text-ink">{product.name}</p>
                            <p className="text-xs text-muted">
                              {product.variantCount} variant{product.variantCount === 1 ? '' : 's'}
                              {product.isFeatured && (
                                <Badge tone="violet" className="ml-2">
                                  Featured
                                </Badge>
                              )}
                              {product.isPreOrder && (
                                <Badge tone="blue" className="ml-2">
                                  Pre-order
                                </Badge>
                              )}
                              {product.dropAt && new Date(product.dropAt).getTime() > Date.now() && (
                                <Badge tone="amber" className="ml-2">
                                  Drops {new Date(product.dropAt).toLocaleString()}
                                </Badge>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={cn(tdClassName, 'font-mono text-xs')}>{product.sku}</td>
                      <td className={tdClassName}>{product.category?.name ?? '—'}</td>
                      <td className={cn(tdClassName, 'whitespace-nowrap')}>
                        <div className="font-medium text-ink">{formatPrice(product.price)}</div>
                        {product.comparePrice !== null && product.comparePrice !== undefined && toNumber(product.comparePrice) > 0 && (
                          <div className="text-xs text-subtle line-through">{formatPrice(product.comparePrice)}</div>
                        )}
                        {product.costPrice !== null && product.costPrice !== undefined ? (
                          <div className="text-xs text-muted">
                            Margin {formatPrice(toNumber(product.price) - toNumber(product.costPrice))}
                          </div>
                        ) : (
                          <div className="text-xs text-amber-700">No cost set</div>
                        )}
                      </td>
                      <td className={tdClassName}>{stockBadge(product.totalStock)}</td>
                      <td className={tdClassName}>
                        {product.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Inactive</Badge>}
                      </td>
                      <td className={cn(tdClassName, 'text-right')}>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Boxes}
                            loading={busy}
                            disabled={busy}
                            onClick={() => handleQuickStock(product)}
                            aria-label={`Update stock for ${product.name}`}
                            title="Update stock"
                          >
                            <span className="hidden xl:inline">Stock</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Edit}
                            disabled={busy}
                            onClick={() => handleEditProduct(product)}
                            aria-label={`Edit ${product.name}`}
                            title="Edit"
                          >
                            <span className="hidden xl:inline">Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Trash2}
                            disabled={busy}
                            onClick={() => handleDelete(product)}
                            aria-label={`Delete ${product.name}`}
                            title="Delete"
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
          <Pagination
            page={pagination.page}
            totalPages={Math.max(pagination.pages, 1)}
            total={pagination.total}
            pageSize={pagination.limit}
            onPageChange={setPage}
          />
        </TableWrapper>
      )}

      {/* Cascade delete warning */}
      <Modal
        open={deleteWarning !== null}
        onClose={() => !deletingEverything && setDeleteWarning(null)}
        size="md"
        locked={deletingEverything}
        title="This product has related data"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteWarning(null)} disabled={deletingEverything}>
              Keep product
            </Button>
            <Button variant="danger" onClick={handleConfirmCascadeDelete} loading={deletingEverything}>
              Delete everything
            </Button>
          </>
        }
      >
        {deleteWarning && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              <span className="font-semibold text-ink">{deleteWarning.productName}</span> is referenced by other
              records. Deleting it will also <span className="font-semibold text-red-600">permanently delete</span> the
              following:
            </p>
            <dl className="divide-y divide-line rounded-lg border border-line bg-[#f6f7f4] text-sm">
              {deleteWarning.relations.orderItems > 0 && (
                <div className="flex items-center justify-between px-4 py-2">
                  <dt className="text-muted">Order line items</dt>
                  <dd className="font-medium text-red-600">{deleteWarning.relations.orderItems}</dd>
                </div>
              )}
              {deleteWarning.relations.cartItems > 0 && (
                <div className="flex items-center justify-between px-4 py-2">
                  <dt className="text-muted">Items in customer carts</dt>
                  <dd className="font-medium text-amber-700">{deleteWarning.relations.cartItems}</dd>
                </div>
              )}
              {deleteWarning.relations.reviews > 0 && (
                <div className="flex items-center justify-between px-4 py-2">
                  <dt className="text-muted">Customer reviews</dt>
                  <dd className="font-medium text-amber-700">{deleteWarning.relations.reviews}</dd>
                </div>
              )}
              <div className="flex items-center justify-between px-4 py-2">
                <dt className="text-muted">Size variants</dt>
                <dd className="font-medium text-ink">{deleteWarning.relations.variants}</dd>
              </div>
            </dl>
            {deleteWarning.relations.orderItems > 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <p>
                  Removing order line items alters order history and customer records. Consider marking the product as
                  inactive instead of deleting it.
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Quick stock */}
      {stockProduct && (
        <QuickStockModal
          product={stockProduct}
          onClose={() => setStockProduct(null)}
          onSaved={() => {
            setStockProduct(null)
            refreshAll()
          }}
        />
      )}

      {/* Create */}
      {showAddModal && (
        <MedicalProductForm
          categories={categories}
          availableColors={availableColors}
          availableSizes={availableSizes}
          onSubmit={handleProductSubmit}
          onClose={() => setShowAddModal(false)}
          isEdit={false}
        />
      )}

      {/* Edit */}
      {editingProduct && (
        <MedicalProductForm
          key={editingProduct.id}
          categories={categories}
          availableColors={availableColors}
          availableSizes={availableSizes}
          onSubmit={handleProductUpdate}
          onClose={() => setEditingProduct(null)}
          isEdit
          initialData={editingProduct}
        />
      )}
    </PageContainer>
  )
}
