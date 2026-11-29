"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Edit, Lock, Palette, Plus, RefreshCw, Ruler, Search, Trash2, X } from 'lucide-react'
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
  labelClassName,
  tableClassName,
  tdClassName,
  thClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------------------
 * Types (mirror app/api/admin/colors + sizes GET payloads)
 * ------------------------------------------------------------------------- */

interface Color {
  id: string
  name: string
  hexCode: string
  pantoneCode?: string | null
  isActive: boolean
  isSystem: boolean
  sortOrder: number
  productCount?: number
  createdAt: string
}

interface Size {
  id: string
  name: string
  label: string
  category: string
  isActive: boolean
  sortOrder: number
  productCount?: number
  createdAt: string
}

type Tab = 'colors' | 'sizes'

const SIZE_CATEGORIES = ['UNISEX', 'WOMEN', 'MEN', 'PETITE', 'TALL']

const HEX_RE = /^#[0-9a-f]{6}$/i
const isValidHex = (value: string) => HEX_RE.test(value)
/** Accepts "#abc123", "abc123" or "#ABC123" and returns "#abc123"; null when invalid. */
const normalizeHex = (value: string): string | null => {
  const trimmed = value.trim()
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  return isValidHex(withHash) ? withHash.toLowerCase() : null
}

const humanize = (value: string) => value.charAt(0) + value.slice(1).toLowerCase()

async function readError(response: Response, fallback: string) {
  try {
    const data = await response.json()
    return typeof data?.error === 'string' ? data.error : fallback
  } catch {
    return fallback
  }
}

const productsLabel = (count = 0) => `${count} product${count === 1 ? '' : 's'}`
// Sizes are counted per product variant by the API, not per product.
const variantsLabel = (count = 0) => `${count} variant${count === 1 ? '' : 's'}`

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

export default function VariantsPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [colors, setColors] = useState<Color[]>([])
  const [sizes, setSizes] = useState<Size[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('colors')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sizeCategory, setSizeCategory] = useState('all')

  const [colorModal, setColorModal] = useState<{ open: boolean; color: Color | null }>({ open: false, color: null })
  const [sizeModal, setSizeModal] = useState<{ open: boolean; size: Size | null }>({ open: false, size: null })
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchAll = useCallback(async (mode: 'initial' | 'refresh' = 'refresh') => {
    if (mode === 'initial') setLoading(true)
    else setRefreshing(true)
    try {
      const [colorsRes, sizesRes] = await Promise.all([
        fetch('/api/admin/colors', { cache: 'no-store' }),
        fetch('/api/admin/sizes', { cache: 'no-store' }),
      ])
      if (!colorsRes.ok) throw new Error(await readError(colorsRes, 'Failed to load colours'))
      if (!sizesRes.ok) throw new Error(await readError(sizesRes, 'Failed to load sizes'))
      const [colorsData, sizesData] = await Promise.all([colorsRes.json(), sizesRes.json()])
      setColors(Array.isArray(colorsData) ? colorsData : [])
      setSizes(Array.isArray(sizesData) ? sizesData : [])
      setError(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load variants'
      if (mode === 'initial') setError(message)
      else toast.error('Could not refresh variants', message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchAll('initial')
  }, [fetchAll])

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const filteredColors = useMemo(
    () =>
      colors.filter(
        (c) =>
          !search ||
          c.name.toLowerCase().includes(search) ||
          c.hexCode.toLowerCase().includes(search) ||
          (c.pantoneCode ?? '').toLowerCase().includes(search),
      ),
    [colors, search],
  )

  const sizeCategoryOptions = useMemo(() => {
    const set = new Set(SIZE_CATEGORIES)
    sizes.forEach((s) => set.add(s.category))
    return Array.from(set)
  }, [sizes])

  const filteredSizes = useMemo(
    () =>
      sizes.filter((s) => {
        if (sizeCategory !== 'all' && s.category !== sizeCategory) return false
        return !search || s.name.toLowerCase().includes(search) || s.label.toLowerCase().includes(search)
      }),
    [sizes, search, sizeCategory],
  )

  const hasFilters = searchInput !== '' || (tab === 'sizes' && sizeCategory !== 'all')
  const clearFilters = () => {
    setSearchInput('')
    setSizeCategory('all')
  }

  const stats = useMemo(
    () => ({
      colors: colors.length,
      activeColors: colors.filter((c) => c.isActive).length,
      sizes: sizes.length,
      activeSizes: sizes.filter((s) => s.isActive).length,
    }),
    [colors, sizes],
  )

  const handleDelete = async (kind: Tab, item: Color | Size) => {
    const noun = kind === 'colors' ? 'colour' : 'size'
    const count = item.productCount ?? 0
    const confirmed = await confirm({
      title: `Delete ${noun} "${item.name}"?`,
      tone: 'danger',
      confirmLabel: `Delete ${noun}`,
      description:
        count > 0 ? (
          <>
            This {noun} is used by <strong>{count}</strong> {kind === 'colors' ? 'product' : 'product variant'}
            {count === 1 ? '' : 's'}. The server will refuse to delete a {noun} that is still in use — remove it from those products
            first. You can still try; the error will be shown here.
          </>
        ) : (
          <>
            The {noun} <strong>{item.name}</strong> will be permanently deleted. This cannot be undone.
          </>
        ),
      onConfirm: async () => {
        setDeletingId(item.id)
        try {
          const response = await fetch(`/api/admin/${kind}/${item.id}`, { method: 'DELETE' })
          if (!response.ok) throw new Error(await readError(response, `Failed to delete ${noun}`))
        } finally {
          setDeletingId(null)
        }
      },
    })
    if (confirmed) {
      toast.success(`${humanize(noun)} deleted`, `"${item.name}" has been removed.`)
      fetchAll()
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading colours and sizes…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState title="Could not load variants" message={error} onRetry={() => fetchAll('initial')} />
      </PageContainer>
    )
  }

  const currentCount = tab === 'colors' ? filteredColors.length : filteredSizes.length
  const totalCount = tab === 'colors' ? colors.length : sizes.length

  return (
    <PageContainer>
      <PageHeader
        title="Product variants"
        description="Global colours and sizes that products can reference."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={() => fetchAll()}>
              Refresh
            </Button>
            <Button variant={tab === 'colors' ? 'primary' : 'secondary'} icon={Plus} onClick={() => setColorModal({ open: true, color: null })}>
              Add colour
            </Button>
            <Button variant={tab === 'sizes' ? 'primary' : 'secondary'} icon={Plus} onClick={() => setSizeModal({ open: true, size: null })}>
              Add size
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Colours" value={stats.colors} icon={Palette} color="violet" onClick={() => setTab('colors')} />
        <StatCard
          label="Active colours"
          value={stats.activeColors}
          icon={CheckCircle2}
          color="emerald"
          hint={stats.colors - stats.activeColors > 0 ? `${stats.colors - stats.activeColors} inactive` : undefined}
        />
        <StatCard label="Sizes" value={stats.sizes} icon={Ruler} color="blue" onClick={() => setTab('sizes')} />
        <StatCard
          label="Active sizes"
          value={stats.activeSizes}
          icon={CheckCircle2}
          color="emerald"
          hint={stats.sizes - stats.activeSizes > 0 ? `${stats.sizes - stats.activeSizes} inactive` : undefined}
        />
      </div>

      <Card className="mb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="inline-flex rounded-lg border border-line bg-[#f6f7f4] p-1" role="tablist" aria-label="Variant type">
            {(
              [
                { id: 'colors', label: 'Colours', icon: Palette, count: colors.length },
                { id: 'sizes', label: 'Sizes', icon: Ruler, count: sizes.length },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  tab === t.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink',
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
                <span className={cn('rounded-full px-1.5 text-xs', tab === t.id ? 'bg-ink text-white' : 'bg-stone text-muted')}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tab === 'colors' ? 'Search by name, hex or Pantone…' : 'Search by name or label…'}
              aria-label={`Search ${tab}`}
              className={`${inputClassName} pl-9`}
            />
          </div>

          {tab === 'sizes' && (
            <select
              value={sizeCategory}
              onChange={(e) => setSizeCategory(e.target.value)}
              aria-label="Filter sizes by category"
              className={`${inputClassName} lg:w-44`}
            >
              <option value="all">All categories</option>
              {sizeCategoryOptions.map((c) => (
                <option key={c} value={c}>
                  {humanize(c)}
                </option>
              ))}
            </select>
          )}

          {hasFilters && (
            <Button variant="ghost" icon={X} onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <p className="mt-3 text-sm text-muted">
          Showing <span className="font-medium text-ink">{currentCount}</span> of{' '}
          <span className="font-medium text-ink">{totalCount}</span> {tab === 'colors' ? 'colours' : 'sizes'}
        </p>
      </Card>

      {tab === 'colors' ? (
        <TableWrapper>
          <table className={tableClassName}>
            <thead>
              <tr>
                <th className={thClassName}>Colour</th>
                <th className={thClassName}>Hex</th>
                <th className={thClassName}>Pantone</th>
                <th className={`${thClassName} text-right`}>Products</th>
                <th className={`${thClassName} text-right`}>Order</th>
                <th className={thClassName}>Status</th>
                <th className={`${thClassName} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredColors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    {hasFilters ? (
                      <EmptyState
                        icon={Search}
                        title="No colours match your search"
                        action={
                          <Button variant="secondary" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        }
                      />
                    ) : (
                      <EmptyState
                        icon={Palette}
                        title="No colours yet"
                        description="Add the colours your products come in so they can be assigned to product variants."
                        action={
                          <Button icon={Plus} onClick={() => setColorModal({ open: true, color: null })}>
                            Add your first colour
                          </Button>
                        }
                      />
                    )}
                  </td>
                </tr>
              ) : (
                filteredColors.map((color) => (
                  <tr key={color.id} className="transition-colors hover:bg-[#f6f7f4]">
                    <td className={tdClassName}>
                      <div className="flex items-center gap-3">
                        <span
                          className="h-9 w-9 flex-shrink-0 rounded-lg border border-line shadow-inner"
                          style={{ backgroundColor: color.hexCode }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium text-ink">
                            {color.name}
                            {color.isSystem && (
                              <Badge tone="sky">
                                <Lock className="h-3 w-3" /> System
                              </Badge>
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={tdClassName}>
                      <code className="rounded bg-mist px-1.5 py-0.5 font-mono text-xs text-muted">{color.hexCode}</code>
                    </td>
                    <td className={`${tdClassName} text-muted`}>{color.pantoneCode || '—'}</td>
                    <td className={`${tdClassName} text-right`}>
                      <Badge tone={(color.productCount ?? 0) > 0 ? 'blue' : 'slate'}>{productsLabel(color.productCount)}</Badge>
                    </td>
                    <td className={`${tdClassName} text-right tabular-nums text-muted`}>{color.sortOrder}</td>
                    <td className={tdClassName}>
                      <Badge tone={color.isActive ? 'green' : 'slate'}>{color.isActive ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className={`${tdClassName} text-right`}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${color.name}`}
                          title="Edit"
                          onClick={() => setColorModal({ open: true, color })}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete ${color.name}`}
                          title={color.isSystem ? 'System colours cannot be deleted' : 'Delete'}
                          className="hover:bg-red-50 hover:text-red-600"
                          disabled={color.isSystem}
                          loading={deletingId === color.id}
                          onClick={() => handleDelete('colors', color)}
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
      ) : (
        <TableWrapper>
          <table className={tableClassName}>
            <thead>
              <tr>
                <th className={thClassName}>Size</th>
                <th className={thClassName}>Label</th>
                <th className={thClassName}>Category</th>
                <th className={`${thClassName} text-right`}>Used by</th>
                <th className={`${thClassName} text-right`}>Order</th>
                <th className={thClassName}>Status</th>
                <th className={`${thClassName} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredSizes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    {hasFilters ? (
                      <EmptyState
                        icon={Search}
                        title="No sizes match your filters"
                        action={
                          <Button variant="secondary" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        }
                      />
                    ) : (
                      <EmptyState
                        icon={Ruler}
                        title="No sizes yet"
                        description="Add the sizes your products come in so they can be assigned to product variants."
                        action={
                          <Button icon={Plus} onClick={() => setSizeModal({ open: true, size: null })}>
                            Add your first size
                          </Button>
                        }
                      />
                    )}
                  </td>
                </tr>
              ) : (
                filteredSizes.map((size) => (
                  <tr key={size.id} className="transition-colors hover:bg-[#f6f7f4]">
                    <td className={tdClassName}>
                      <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-line bg-[#f6f7f4] px-2 font-semibold text-ink">
                        {size.name}
                      </span>
                    </td>
                    <td className={tdClassName}>{size.label}</td>
                    <td className={tdClassName}>
                      <Badge tone="slate">{humanize(size.category)}</Badge>
                    </td>
                    <td className={`${tdClassName} text-right`}>
                      <Badge tone={(size.productCount ?? 0) > 0 ? 'blue' : 'slate'}>{variantsLabel(size.productCount)}</Badge>
                    </td>
                    <td className={`${tdClassName} text-right tabular-nums text-muted`}>{size.sortOrder}</td>
                    <td className={tdClassName}>
                      <Badge tone={size.isActive ? 'green' : 'slate'}>{size.isActive ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className={`${tdClassName} text-right`}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit size ${size.name}`}
                          title="Edit"
                          onClick={() => setSizeModal({ open: true, size })}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete size ${size.name}`}
                          title="Delete"
                          className="hover:bg-red-50 hover:text-red-600"
                          loading={deletingId === size.id}
                          onClick={() => handleDelete('sizes', size)}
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
      )}

      {colorModal.open && (
        <ColorFormModal
          color={colorModal.color}
          onClose={() => setColorModal({ open: false, color: null })}
          onSaved={(name, mode) => {
            setColorModal({ open: false, color: null })
            toast.success(mode === 'create' ? 'Colour created' : 'Colour updated', `"${name}" has been saved.`)
            fetchAll()
          }}
        />
      )}

      {sizeModal.open && (
        <SizeFormModal
          size={sizeModal.size}
          categories={sizeCategoryOptions}
          onClose={() => setSizeModal({ open: false, size: null })}
          onSaved={(name, mode) => {
            setSizeModal({ open: false, size: null })
            toast.success(mode === 'create' ? 'Size created' : 'Size updated', `"${name}" has been saved.`)
            fetchAll()
          }}
        />
      )}
    </PageContainer>
  )
}

/* ---------------------------------------------------------------------------
 * Colour presets (medical wear palette) shown as quick-pick chips in the modal
 * ------------------------------------------------------------------------- */

interface Preset {
  name: string
  hex: string
  pantone: string
}

const COLOR_PRESETS: Record<string, Preset[]> = {
  Blues: [
    { name: 'Navy Blue', hex: '#003366', pantone: '533C' },
    { name: 'Royal Blue', hex: '#4169E1', pantone: '286C' },
    { name: 'Ceil Blue', hex: '#8AC5D8', pantone: '5415C' },
    { name: 'Caribbean Blue', hex: '#00CED1', pantone: '3125C' },
    { name: 'Galaxy Blue', hex: '#2C5985', pantone: '7469C' },
    { name: 'Powder Blue', hex: '#B0E0E6', pantone: '656C' },
    { name: 'Slate Blue', hex: '#6A5ACD', pantone: '2725C' },
    { name: 'Turquoise', hex: '#40E0D0', pantone: '3252C' },
    { name: 'Deep Turquoise', hex: '#00B4D8', pantone: '3145C' },
    { name: 'Lagoon Blue', hex: '#006A8E', pantone: '315C' },
    { name: 'Deep Lagoon', hex: '#003F5C', pantone: '3035C' },
    { name: 'Tropical Teal', hex: '#17A2B8', pantone: '632C' },
    { name: 'Ocean Blue', hex: '#0077BE', pantone: '3005C' },
    { name: 'Aqua Marine', hex: '#7FDBFF', pantone: '3115C' },
    { name: 'Peacock Blue', hex: '#005F73', pantone: '3155C' },
    { name: 'Steel Blue', hex: '#4682B4', pantone: '5415C' },
    { name: 'Whispy Blue', hex: '#E8F4FD', pantone: '656C' },
  ],
  Greens: [
    { name: 'Surgical Green', hex: '#7CB342', pantone: '7489C' },
    { name: 'Hunter Green', hex: '#355E3B', pantone: '5535C' },
    { name: 'Sage Green', hex: '#87A96B', pantone: '5783C' },
    { name: 'Olive', hex: '#6B8E23', pantone: '5757C' },
    { name: 'Mint', hex: '#98FB98', pantone: '351C' },
    { name: 'Emerald', hex: '#50C878', pantone: '3415C' },
    { name: 'Seafoam', hex: '#93E9BE', pantone: '332C' },
    { name: 'Teal', hex: '#008B8B', pantone: '3155C' },
    { name: 'Forest Green', hex: '#228B22', pantone: '356C' },
    { name: 'Pine Green', hex: '#01796F', pantone: '569C' },
    { name: 'Jade Green', hex: '#00A86B', pantone: '3405C' },
    { name: 'Kelly Green', hex: '#4CBB17', pantone: '354C' },
    { name: 'Lime Green', hex: '#32CD32', pantone: '375C' },
    { name: 'Spring Green', hex: '#00FF7F', pantone: '354C' },
  ],
  Neutrals: [
    { name: 'Black', hex: '#000000', pantone: 'Black C' },
    { name: 'Charcoal', hex: '#36454F', pantone: '432C' },
    { name: 'Pewter Gray', hex: '#91989F', pantone: '429C' },
    { name: 'White', hex: '#FFFFFF', pantone: 'White' },
    { name: 'Light Gray', hex: '#D3D3D3', pantone: '420C' },
    { name: 'Medium Gray', hex: '#808080', pantone: '424C' },
    { name: 'Dark Gray', hex: '#2F2F2F', pantone: '426C' },
    { name: 'Silver', hex: '#C0C0C0', pantone: '877C' },
    { name: 'Ash Gray', hex: '#B2BEB5', pantone: '5665C' },
    { name: 'Stone Gray', hex: '#928E85', pantone: 'Warm Gray 8C' },
  ],
  Accents: [
    { name: 'Wine', hex: '#722F37', pantone: '7428C' },
    { name: 'Burgundy', hex: '#800020', pantone: '7421C' },
    { name: 'Plum', hex: '#8E4585', pantone: '2583C' },
    { name: 'Hot Pink', hex: '#EC4899', pantone: '219C' },
    { name: 'Purple', hex: '#7C3AED', pantone: '2665C' },
    { name: 'Lavender', hex: '#E6E6FA', pantone: '2635C' },
    { name: 'Coral', hex: '#FF7F50', pantone: '16-1546' },
    { name: 'Peach', hex: '#FFCBA4', pantone: '162C' },
    { name: 'Mauve', hex: '#E0B4D6', pantone: '2573C' },
    { name: 'Rose Gold', hex: '#E8B4CB', pantone: '197C' },
    { name: 'Deep Red', hex: '#8B0000', pantone: '18-1763' },
    { name: 'Crimson', hex: '#DC143C', pantone: '18-1664' },
  ],
}

/* ---------------------------------------------------------------------------
 * Colour create / edit modal
 * ------------------------------------------------------------------------- */

interface ColorForm {
  name: string
  hexCode: string
  pantoneCode: string
  sortOrder: string
  isActive: boolean
}

function ColorFormModal({
  color,
  onClose,
  onSaved,
}: {
  color: Color | null
  onClose: () => void
  onSaved: (name: string, mode: 'create' | 'edit') => void
}) {
  const toast = useToast()
  const isEdit = color !== null
  const [form, setForm] = useState<ColorForm>({
    name: color?.name ?? '',
    hexCode: color?.hexCode ?? '#4169e1',
    pantoneCode: color?.pantoneCode ?? '',
    sortOrder: color ? String(color.sortOrder) : '',
    isActive: color?.isActive ?? true,
  })
  const [errors, setErrors] = useState<Partial<Record<keyof ColorForm, string>>>({})
  const [saving, setSaving] = useState(false)
  const [showPresets, setShowPresets] = useState(!isEdit)
  const [presetGroup, setPresetGroup] = useState<keyof typeof COLOR_PRESETS>('Blues')

  const update = <K extends keyof ColorForm>(key: K, value: ColorForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const normalizedHex = normalizeHex(form.hexCode)
  const swatchHex = normalizedHex ?? '#ffffff'

  const validate = () => {
    const next: typeof errors = {}
    if (!form.name.trim()) next.name = 'Name is required.'
    if (!normalizedHex) next.hexCode = 'Enter a 6-digit hex colour, e.g. #4169e1.'
    if (form.sortOrder !== '' && !/^-?\d+$/.test(form.sortOrder)) next.sortOrder = 'Sort order must be a whole number.'
    return next
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validate()
    setErrors(validation)
    if (Object.keys(validation).length > 0 || !normalizedHex) return

    setSaving(true)
    try {
      // Matches app/api/admin/colors (POST) and /colors/[id] (PUT): name + hexCode required,
      // pantoneCode optional; PUT also accepts isActive and sortOrder.
      const payload = {
        name: form.name.trim(),
        hexCode: normalizedHex,
        pantoneCode: form.pantoneCode.trim() || undefined,
        sortOrder: form.sortOrder === '' ? undefined : Number(form.sortOrder),
        ...(isEdit ? { isActive: form.isActive } : {}),
      }
      const response = await fetch(isEdit ? `/api/admin/colors/${color.id}` : '/api/admin/colors', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await readError(response, 'Failed to save colour'))
      onSaved(payload.name, isEdit ? 'edit' : 'create')
    } catch (err) {
      toast.error(isEdit ? 'Could not update colour' : 'Could not create colour', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={saving}
      size="md"
      title={isEdit ? 'Edit colour' : 'New colour'}
      description={
        isEdit
          ? color.isSystem
            ? 'This is a system colour. It can be renamed and adjusted but not deleted.'
            : `Update "${color.name}".`
          : 'Pick a preset or define a custom colour.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="color-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Create colour'}
          </Button>
        </>
      }
    >
      <form id="color-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Live preview */}
        <div className="flex items-center gap-4 rounded-lg border border-line bg-[#f6f7f4] p-3">
          <span
            className="h-14 w-14 flex-shrink-0 rounded-lg border border-line shadow-inner"
            style={{ backgroundColor: swatchHex }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{form.name.trim() || 'Untitled colour'}</p>
            <p className="font-mono text-xs text-muted">{normalizedHex ?? 'Invalid hex'}</p>
          </div>
        </div>

        <Field label="Name" htmlFor="color-name" required error={errors.name}>
          <input
            id="color-name"
            type="text"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            placeholder="e.g. Ceil Blue"
            className={inputClassName}
            disabled={saving}
            autoFocus
          />
        </Field>

        <Field label="Hex code" htmlFor="color-hex" required error={errors.hexCode} hint="Use the picker or type a value such as #4169e1.">
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick colour"
              value={swatchHex}
              onChange={(e) => update('hexCode', e.target.value.toLowerCase())}
              disabled={saving}
              className="h-10 w-12 flex-shrink-0 cursor-pointer rounded-lg border border-field bg-white p-1 disabled:cursor-not-allowed"
            />
            <input
              id="color-hex"
              type="text"
              value={form.hexCode}
              onChange={(e) => update('hexCode', e.target.value)}
              onBlur={() => {
                const normalized = normalizeHex(form.hexCode)
                if (normalized) update('hexCode', normalized)
              }}
              placeholder="#000000"
              maxLength={7}
              spellCheck={false}
              className={cn(inputClassName, 'font-mono', errors.hexCode && 'border-red-400 focus:border-red-500 focus:ring-red-100')}
              disabled={saving}
            />
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Pantone code" htmlFor="color-pantone" hint="Optional reference, e.g. 533C.">
            <input
              id="color-pantone"
              type="text"
              value={form.pantoneCode}
              onChange={(e) => update('pantoneCode', e.target.value)}
              placeholder="e.g. 533C"
              className={inputClassName}
              disabled={saving}
            />
          </Field>
          <Field label="Sort order" htmlFor="color-sort" error={errors.sortOrder} hint="Lower numbers appear first.">
            <input
              id="color-sort"
              type="number"
              inputMode="numeric"
              step={1}
              value={form.sortOrder}
              onChange={(e) => update('sortOrder', e.target.value)}
              placeholder={isEdit ? '' : 'Auto (last)'}
              className={inputClassName}
              disabled={saving}
            />
          </Field>
        </div>

        {isEdit && (
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => update('isActive', e.target.checked)}
              className="h-4 w-4 rounded border-field text-ink focus:ring-pine"
              disabled={saving}
            />
            <span>
              <span className="font-medium text-ink">Active</span>
              <span className="block text-xs text-muted">Inactive colours stay attached to products but are hidden from pickers.</span>
            </span>
          </label>
        )}

        {/* Presets */}
        <div className="rounded-lg border border-line">
          <button
            type="button"
            onClick={() => setShowPresets((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium text-ink hover:bg-[#f6f7f4]"
            aria-expanded={showPresets}
          >
            <span className="inline-flex items-center gap-2">
              <Palette className="h-4 w-4 text-subtle" /> Medical wear presets
            </span>
            <span className="text-xs text-muted">{showPresets ? 'Hide' : 'Show'}</span>
          </button>
          {showPresets && (
            <div className="border-t border-line p-3">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {(Object.keys(COLOR_PRESETS) as Array<keyof typeof COLOR_PRESETS>).map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() => setPresetGroup(group)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                      presetGroup === group ? 'bg-ink text-white' : 'bg-mist text-muted hover:bg-stone',
                    )}
                  >
                    {group}
                  </button>
                ))}
              </div>
              <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                {COLOR_PRESETS[presetGroup].map((preset) => {
                  const selected = normalizedHex === preset.hex.toLowerCase()
                  return (
                    <button
                      key={`${preset.name}-${preset.hex}`}
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setForm((f) => ({ ...f, name: preset.name, hexCode: preset.hex.toLowerCase(), pantoneCode: preset.pantone }))
                        setErrors((e) => ({ ...e, name: undefined, hexCode: undefined }))
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors hover:bg-[#f6f7f4]',
                        selected ? 'border-ink bg-[#f6f7f4]' : 'border-line',
                      )}
                      title={`${preset.hex} · Pantone ${preset.pantone}`}
                    >
                      <span className="h-5 w-5 flex-shrink-0 rounded border border-line" style={{ backgroundColor: preset.hex }} />
                      <span className="truncate text-ink">{preset.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </form>
    </Modal>
  )
}

/* ---------------------------------------------------------------------------
 * Size create / edit modal
 * ------------------------------------------------------------------------- */

interface SizeForm {
  name: string
  label: string
  category: string
  sortOrder: string
  isActive: boolean
}

function SizeFormModal({
  size,
  categories,
  onClose,
  onSaved,
}: {
  size: Size | null
  categories: string[]
  onClose: () => void
  onSaved: (name: string, mode: 'create' | 'edit') => void
}) {
  const toast = useToast()
  const isEdit = size !== null
  const [form, setForm] = useState<SizeForm>({
    name: size?.name ?? '',
    label: size?.label ?? '',
    category: size?.category ?? 'UNISEX',
    sortOrder: size ? String(size.sortOrder) : '',
    isActive: size?.isActive ?? true,
  })
  const [errors, setErrors] = useState<Partial<Record<keyof SizeForm, string>>>({})
  const [saving, setSaving] = useState(false)

  const update = <K extends keyof SizeForm>(key: K, value: SizeForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const validate = () => {
    const next: typeof errors = {}
    if (!form.name.trim()) next.name = 'Size name is required.'
    if (!form.label.trim()) next.label = 'Label is required.'
    if (!form.category) next.category = 'Category is required.'
    if (form.sortOrder !== '' && !/^-?\d+$/.test(form.sortOrder)) next.sortOrder = 'Sort order must be a whole number.'
    return next
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validate()
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setSaving(true)
    try {
      // Matches app/api/admin/sizes (POST) and /sizes/[id] (PUT): name + label required,
      // category defaults to UNISEX server-side; name is upper-cased server-side too.
      const payload = {
        name: form.name.trim().toUpperCase(),
        label: form.label.trim(),
        category: form.category,
        sortOrder: form.sortOrder === '' ? undefined : Number(form.sortOrder),
        ...(isEdit ? { isActive: form.isActive } : {}),
      }
      const response = await fetch(isEdit ? `/api/admin/sizes/${size.id}` : '/api/admin/sizes', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await readError(response, 'Failed to save size'))
      onSaved(payload.name, isEdit ? 'edit' : 'create')
    } catch (err) {
      toast.error(isEdit ? 'Could not update size' : 'Could not create size', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={saving}
      size="sm"
      title={isEdit ? 'Edit size' : 'New size'}
      description={isEdit ? `Update "${size.name}" (${humanize(size.category)}).` : 'Size names are stored upper-case and must be unique per category.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="size-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Create size'}
          </Button>
        </>
      }
    >
      <form id="size-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[7rem_1fr]">
          <Field label="Name" htmlFor="size-name" required error={errors.name}>
            <input
              id="size-name"
              type="text"
              value={form.name}
              onChange={(e) => update('name', e.target.value.toUpperCase())}
              placeholder="XL"
              className={`${inputClassName} font-semibold uppercase`}
              disabled={saving}
              autoFocus
            />
          </Field>
          <Field label="Label" htmlFor="size-label" required error={errors.label}>
            <input
              id="size-label"
              type="text"
              value={form.label}
              onChange={(e) => update('label', e.target.value)}
              placeholder="Extra Large"
              className={inputClassName}
              disabled={saving}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="size-category" required error={errors.category}>
            <select
              id="size-category"
              value={form.category}
              onChange={(e) => update('category', e.target.value)}
              className={inputClassName}
              disabled={saving}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {humanize(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Sort order" htmlFor="size-sort" error={errors.sortOrder} hint="Lower numbers appear first.">
            <input
              id="size-sort"
              type="number"
              inputMode="numeric"
              step={1}
              value={form.sortOrder}
              onChange={(e) => update('sortOrder', e.target.value)}
              placeholder={isEdit ? '' : 'Auto (last)'}
              className={inputClassName}
              disabled={saving}
            />
          </Field>
        </div>

        {isEdit && (
          <div>
            <span className={labelClassName}>Status</span>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => update('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-field text-ink focus:ring-pine"
                disabled={saving}
              />
              <span>
                <span className="font-medium text-ink">Active</span>
                <span className="block text-xs text-muted">Inactive sizes stay attached to products but are hidden from pickers.</span>
              </span>
            </label>
          </div>
        )}
      </form>
    </Modal>
  )
}
