"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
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

interface ProductImage {
  url: string
  isMain?: boolean
}

interface ProductSummary {
  id: string
  name: string
  sku: string
  price: number | string
  comparePrice?: number | string | null
  isActive?: boolean
  totalStock?: number
  category?: { name: string } | null
  colors?: Array<{ images?: ProductImage[] }>
}

interface FeaturedProduct {
  id: string
  productId: string
  title?: string | null
  description?: string | null
  badge?: string | null
  isActive: boolean
  sortOrder: number
  product?: ProductSummary | null
}

interface FormState {
  title: string
  badge: string
  description: string
}

const EMPTY_FORM: FormState = { title: '', badge: '', description: '' }
const BADGE_SUGGESTIONS = ['New', 'Sale', 'Best seller', 'Limited edition']

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json()
    return body?.error || body?.message || fallback
  } catch {
    return fallback
  }
}

function formatPrice(value: number | string | null | undefined) {
  const n = Number(value)
  return Number.isFinite(n) ? `${n.toFixed(2)} TND` : '—'
}

function productImage(product?: ProductSummary | null): string | null {
  if (!product?.colors) return null
  for (const color of product.colors) {
    const main = color.images?.find((img) => img.isMain)
    if (main?.url) return main.url
  }
  return product.colors[0]?.images?.[0]?.url ?? null
}

/** Full PUT body: the API writes every field it receives, so always send the complete record. */
function toPutBody(item: FeaturedProduct, overrides: Partial<FeaturedProduct> = {}) {
  const merged = { ...item, ...overrides }
  return {
    productId: merged.productId,
    title: merged.title || null,
    description: merged.description || null,
    badge: merged.badge || null,
    isActive: merged.isActive,
    sortOrder: merged.sortOrder,
  }
}

function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

function Thumb({ product, dimmed }: { product?: ProductSummary | null; dimmed?: boolean }) {
  const src = productImage(product)
  return (
    <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-mist">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={product?.name ?? ''} className={`h-full w-full object-cover ${dimmed ? 'opacity-60' : ''}`} />
      ) : (
        <Package className="h-5 w-5 text-subtle" />
      )}
    </div>
  )
}

export default function FeaturedProducts() {
  const toast = useToast()
  const confirm = useConfirm()

  const [items, setItems] = useState<FeaturedProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  // Add / edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<FeaturedProduct | null>(null)
  const [selected, setSelected] = useState<ProductSummary | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  // Product picker
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query, 300)
  const [results, setResults] = useState<ProductSummary[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    try {
      setLoadError(null)
      const res = await fetch('/api/admin/homepage/featured-products?all=true')
      if (!res.ok) throw new Error(await readError(res, 'Failed to load featured products'))
      const data: FeaturedProduct[] = await res.json()
      setItems([...data].sort((a, b) => a.sortOrder - b.sortOrder))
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

  const featuredIds = useMemo(() => new Set(items.map((i) => i.productId)), [items])

  // Search products while the add modal is open (empty query shows the most recent products).
  useEffect(() => {
    if (!modalOpen || editing) return
    let cancelled = false
    const run = async () => {
      setSearching(true)
      setSearchError(null)
      try {
        const params = new URLSearchParams({ limit: '20', page: '1' })
        if (debouncedQuery.trim()) params.set('search', debouncedQuery.trim())
        const res = await fetch(`/api/admin/products?${params.toString()}`)
        if (!res.ok) throw new Error(await readError(res, 'Failed to search products'))
        const data = await res.json()
        if (!cancelled) setResults(data.products || [])
      } catch (error) {
        if (!cancelled) setSearchError((error as Error).message)
      } finally {
        if (!cancelled) setSearching(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [modalOpen, editing, debouncedQuery])

  const openAdd = () => {
    setEditing(null)
    setSelected(null)
    setForm(EMPTY_FORM)
    setQuery('')
    setResults([])
    setModalOpen(true)
  }

  const openEdit = (item: FeaturedProduct) => {
    setEditing(item)
    setSelected(item.product ?? null)
    setForm({ title: item.title || '', badge: item.badge || '', description: item.description || '' })
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
    setSelected(null)
  }

  const handleSave = async () => {
    if (saving || (!editing && !selected)) return
    setSaving(true)
    try {
      const url = editing ? `/api/admin/homepage/featured-products?id=${editing.id}` : '/api/admin/homepage/featured-products'
      const body = editing
        ? toPutBody(editing, { title: form.title.trim(), badge: form.badge.trim(), description: form.description.trim() })
        : {
            productId: selected!.id,
            title: form.title.trim() || null,
            badge: form.badge.trim() || null,
            description: form.description.trim() || null,
            sortOrder: items.length,
          }
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(await readError(res, 'Failed to save featured product'))
      toast.success(editing ? 'Featured product updated' : 'Product added to homepage')
      setModalOpen(false)
      setEditing(null)
      setSelected(null)
      await fetchData()
    } catch (error) {
      toast.error('Could not save', (error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async (item: FeaturedProduct) => {
    const name = item.title || item.product?.name || 'this product'
    await confirm({
      title: 'Remove from homepage?',
      description: `"${name}" will no longer be featured on the homepage. The product itself is not deleted.`,
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: async () => {
        const res = await fetch(`/api/admin/homepage/featured-products?id=${item.id}`, { method: 'DELETE' })
        if (!res.ok) throw new Error(await readError(res, 'Failed to remove featured product'))
        toast.success('Removed from homepage')
        await fetchData()
      },
    })
  }

  const toggleActive = async (item: FeaturedProduct) => {
    setBusyId(item.id)
    try {
      const res = await fetch(`/api/admin/homepage/featured-products?id=${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPutBody(item, { isActive: !item.isActive })),
      })
      if (!res.ok) throw new Error(await readError(res, 'Failed to update featured product'))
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
    setItems(reordered.map((item, i) => ({ ...item, sortOrder: i })))
    try {
      const results = await Promise.all(
        changed.map(({ item, sortOrder }) =>
          fetch(`/api/admin/homepage/featured-products?id=${item.id}`, {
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
  const canSubmit = editing ? true : !!selected

  return (
    <Card>
      <CardHeader
        title="Featured products"
        description={
          loading
            ? 'Products highlighted on the homepage.'
            : `${items.length} featured · ${activeCount} visible on the homepage. The storefront shows the first 8 in this order.`
        }
        actions={
          <Button icon={Plus} onClick={openAdd} disabled={loading || !!loadError}>
            Add product
          </Button>
        }
      />

      {loading ? (
        <LoadingState label="Loading featured products…" className="min-h-[200px]" />
      ) : loadError ? (
        <ErrorState title="Could not load featured products" message={loadError} onRetry={retryLoad} className="min-h-[200px]" />
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line">
          <EmptyState
            icon={Package}
            title="No featured products yet"
            description="Feature your best sellers or new arrivals so customers see them first."
            action={
              <Button icon={Plus} onClick={openAdd}>
                Add your first product
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.map((item, index) => {
            const product = item.product
            const name = item.title || product?.name || 'Unknown product'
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

                <Thumb product={product} dimmed={!item.isActive} />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`truncate text-sm font-medium ${item.isActive ? 'text-ink' : 'text-muted'}`}>{name}</p>
                    {item.badge && <Badge tone="amber">{item.badge}</Badge>}
                    <Badge tone={item.isActive ? 'green' : 'slate'}>{item.isActive ? 'Visible' : 'Hidden'}</Badge>
                    {product && product.isActive === false && <Badge tone="red">Product inactive</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {product ? (
                      <>
                        {product.sku}
                        {product.category?.name ? ` · ${product.category.name}` : ''} · {formatPrice(product.price)}
                      </>
                    ) : (
                      'Product no longer exists'
                    )}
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
                    onClick={() => handleRemove(item)}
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
        title={editing ? 'Edit featured product' : 'Add featured product'}
        description={editing ? undefined : 'Search by name or SKU, pick a product, then optionally customise how it appears.'}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving} disabled={!canSubmit}>
              {editing ? 'Save changes' : 'Add to homepage'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {editing ? (
            <div className="flex items-center gap-3 rounded-lg border border-line bg-[#f6f7f4] p-3">
              <Thumb product={editing.product} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{editing.product?.name ?? 'Unknown product'}</p>
                <p className="text-xs text-muted">
                  {editing.product?.sku} · {formatPrice(editing.product?.price)}
                </p>
              </div>
            </div>
          ) : selected ? (
            <div className="flex items-center gap-3 rounded-lg border border-ink bg-[#f6f7f4] p-3">
              <Thumb product={selected} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{selected.name}</p>
                <p className="text-xs text-muted">
                  {selected.sku} · {formatPrice(selected.price)}
                </p>
              </div>
              <Button variant="ghost" size="sm" icon={X} onClick={() => setSelected(null)} disabled={saving}>
                Change
              </Button>
            </div>
          ) : (
            <div>
              <Field label="Product" htmlFor="fp-search" required>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                  <input
                    id="fp-search"
                    type="search"
                    className={`${inputClassName} pl-9`}
                    placeholder="Search products by name or SKU…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoComplete="off"
                  />
                </div>
              </Field>
              <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-line">
                {searching && results.length === 0 ? (
                  <LoadingState label="Searching…" className="min-h-[120px]" />
                ) : searchError ? (
                  <p className="p-4 text-sm text-red-600">{searchError}</p>
                ) : results.length === 0 ? (
                  <p className="p-4 text-sm text-muted">
                    {debouncedQuery.trim() ? `No products match "${debouncedQuery.trim()}".` : 'No products found.'}
                  </p>
                ) : (
                  <ul className={`divide-y divide-line ${searching ? 'opacity-60' : ''}`}>
                    {results.map((product) => {
                      const already = featuredIds.has(product.id)
                      return (
                        <li key={product.id}>
                          <button
                            type="button"
                            disabled={already}
                            onClick={() => setSelected(product)}
                            className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-[#f6f7f4] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Thumb product={product} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-ink">{product.name}</p>
                              <p className="truncate text-xs text-muted">
                                {product.sku}
                                {product.category?.name ? ` · ${product.category.name}` : ''} · {formatPrice(product.price)}
                                {typeof product.totalStock === 'number' && product.totalStock <= 0 ? ' · Out of stock' : ''}
                              </p>
                            </div>
                            {already ? (
                              <Badge tone="slate">
                                <Check className="h-3 w-3" /> Featured
                              </Badge>
                            ) : product.isActive === false ? (
                              <Badge tone="red">Inactive</Badge>
                            ) : null}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              <p className="mt-1.5 text-xs text-muted">Showing up to 20 results. Refine your search to find more.</p>
            </div>
          )}

          {(editing || selected) && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Custom title" htmlFor="fp-title" hint="Leave empty to use the product name.">
                  <input
                    id="fp-title"
                    type="text"
                    className={inputClassName}
                    value={form.title}
                    disabled={saving}
                    placeholder={editing?.product?.name ?? selected?.name ?? ''}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </Field>
                <Field label="Badge" htmlFor="fp-badge" hint="Short label shown on the product card.">
                  <input
                    id="fp-badge"
                    type="text"
                    list="fp-badge-suggestions"
                    className={inputClassName}
                    value={form.badge}
                    disabled={saving}
                    placeholder="e.g. New, Sale"
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  />
                  <datalist id="fp-badge-suggestions">
                    {BADGE_SUGGESTIONS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </Field>
              </div>
              <Field label="Description" htmlFor="fp-description" hint="Optional short line shown under the product name.">
                <textarea
                  id="fp-description"
                  rows={2}
                  className={inputClassName}
                  value={form.description}
                  disabled={saving}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </Field>
            </>
          )}
        </div>
      </Modal>
    </Card>
  )
}
