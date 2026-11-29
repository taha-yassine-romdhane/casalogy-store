"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, CalendarDays, Package, Plus, Sparkles, Tag, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Field,
  LoadingState,
  PageContainer,
  PageHeader,
  inputClassName,
  useConfirm,
  useToast,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'
import {
  Announcement,
  AnnouncementItem,
  AnnouncementItemType,
  DEFAULT_ANNOUNCEMENT,
  MAX_ANNOUNCEMENT_ITEMS,
  sanitizeAnnouncement,
} from '@/lib/announcement'

interface ProductOption {
  id: string
  name: string
  price: string | number
  isActive: boolean
}

interface PromoOption {
  id: string
  code: string
  isActive: boolean
}

const TYPE_META: Record<AnnouncementItemType, { label: string; icon: typeof Sparkles; hint: string }> = {
  news: { label: 'News', icon: Sparkles, hint: 'A short line about something new.' },
  promo: { label: 'Promo code', icon: Tag, hint: 'Shows the code with a "Copy code" button.' },
  product: { label: 'Product', icon: Package, hint: 'Shows the product photo, name and price, linked to its page.' },
  event: { label: 'Event', icon: CalendarDays, hint: 'An event with its date and place.' },
}

const newItem = (type: AnnouncementItemType): AnnouncementItem => ({
  id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  type,
  title: '',
  text: '',
  link: '',
  productId: '',
  promoCode: '',
  date: '',
})

const linkError = (link: string) =>
  link && !(link.startsWith('/') && !link.startsWith('//')) && !/^https:\/\//i.test(link)
    ? 'Start with / for a page of the store (e.g. /new-arrivals) or with https://'
    : undefined

export default function AnnouncementsPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [draft, setDraft] = useState<Announcement>(DEFAULT_ANNOUNCEMENT)
  const [saved, setSaved] = useState<Announcement>(DEFAULT_ANNOUNCEMENT)
  const [products, setProducts] = useState<ProductOption[]>([])
  const [promos, setPromos] = useState<PromoOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<'save' | 'republish' | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/settings?keys=announcement', { cache: 'no-store' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to load the announcement')
      const current = data.announcement ? sanitizeAnnouncement(data.announcement) : DEFAULT_ANNOUNCEMENT
      setDraft(current)
      setSaved(current)

      // Pick lists are helpers: the page still works if they fail to load
      const [productsRes, promosRes] = await Promise.all([
        fetch('/api/admin/products?limit=200', { cache: 'no-store' }).catch(() => null),
        fetch('/api/admin/promo-codes', { cache: 'no-store' }).catch(() => null),
      ])
      if (productsRes?.ok) {
        const list = await productsRes.json().catch(() => ({}))
        setProducts(Array.isArray(list.products) ? list.products : [])
      }
      if (promosRes?.ok) {
        const list = await promosRes.json().catch(() => [])
        setPromos(Array.isArray(list) ? list : [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the announcement')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved])

  const update = <K extends keyof Announcement>(key: K, value: Announcement[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const updateItem = (id: string, patch: Partial<AnnouncementItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) }))
  const removeItem = (id: string) => setDraft((d) => ({ ...d, items: d.items.filter((item) => item.id !== id) }))
  const moveItem = (index: number, direction: -1 | 1) =>
    setDraft((d) => {
      const items = [...d.items]
      const target = index + direction
      if (target < 0 || target >= items.length) return d
      ;[items[index], items[target]] = [items[target], items[index]]
      return { ...d, items }
    })

  const itemError = (item: AnnouncementItem): string | undefined => {
    if (item.type === 'product') return item.productId ? undefined : 'Choose a product.'
    if (item.type === 'promo' && !item.promoCode.trim()) return 'Enter or choose a promo code.'
    if (!item.title.trim()) return 'Add a title.'
    return linkError(item.link)
  }

  const errors = {
    title: draft.title.trim() ? undefined : 'The popup needs a title.',
    buttonLink: linkError(draft.buttonLink),
    button:
      !!draft.buttonLabel.trim() !== !!draft.buttonLink.trim()
        ? 'Fill in both the button text and its link, or leave both empty.'
        : undefined,
    items: draft.items.some((item) => itemError(item)),
  }
  const hasErrors = !!errors.title || !!errors.buttonLink || !!errors.button || errors.items

  const save = async (republish: boolean) => {
    setSubmitted(true)
    if (hasErrors) {
      toast.error('Please fix the highlighted fields')
      return
    }
    if (republish) {
      const ok = await confirm({
        title: 'Show this popup to everyone again?',
        description:
          'Every visitor will see the popup once more on their next visit, including people who already closed the current one. Use this when the content is really new.',
        confirmLabel: 'Save and show again',
      })
      if (!ok) return
    }

    const value: Announcement = sanitizeAnnouncement({
      ...draft,
      version: republish ? `v${Date.now().toString(36)}` : saved.version,
    })
    setSaving(republish ? 'republish' : 'save')
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'announcement', value }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to save')
      setDraft(value)
      setSaved(value)
      setSubmitted(false)
      toast.success(
        republish ? 'Saved and republished' : 'Announcement saved',
        republish
          ? 'Every visitor will see the popup once on their next visit.'
          : 'People who have not seen the popup yet will get this version. People who already closed it will not see it again.',
      )
    } catch (err) {
      toast.error('Could not save the announcement', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(null)
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading the announcement…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState title="Could not load the announcement" message={error} onRetry={load} />
      </PageContainer>
    )
  }

  const productName = (id: string) => products.find((p) => p.id === id)?.name

  return (
    <PageContainer>
      <PageHeader
        title="Announcements"
        description="The popup visitors see the first time they open the store: news, promo codes, products and events."
        actions={
          <>
            {dirty && <span className="text-sm text-amber-700">Unsaved changes</span>}
            <Button variant="secondary" onClick={() => save(false)} loading={saving === 'save'} disabled={!dirty || saving !== null}>
              Save
            </Button>
            <Button onClick={() => save(true)} loading={saving === 'republish'} disabled={saving !== null}>
              Save and show to everyone again
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Popup" description="Each visitor sees it once. Saving does not show it again to people who already closed it." />
            <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-[#f6f7f4] p-3">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => update('enabled', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#385f58]"
              />
              <span>
                <span className="block text-sm font-medium text-ink">Show the popup on the store</span>
                <span className="mt-0.5 block text-xs text-muted">Switch off to hide it completely.</span>
              </span>
            </label>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Small line above the title" htmlFor="ann-eyebrow" hint='For example "What&apos;s new" or "This week".'>
                <input id="ann-eyebrow" value={draft.eyebrow} maxLength={40} onChange={(e) => update('eyebrow', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Title" htmlFor="ann-title" required error={submitted ? errors.title : undefined}>
                <input id="ann-title" value={draft.title} maxLength={90} onChange={(e) => update('title', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Short text" htmlFor="ann-text" className="sm:col-span-2" hint={`${draft.text.length}/240`}>
                <textarea id="ann-text" value={draft.text} maxLength={240} rows={2} onChange={(e) => update('text', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Button text" htmlFor="ann-button" error={submitted ? errors.button : undefined} hint="Leave empty for no button.">
                <input id="ann-button" value={draft.buttonLabel} maxLength={40} onChange={(e) => update('buttonLabel', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Button link" htmlFor="ann-button-link" error={submitted ? errors.buttonLink : undefined} hint="A store page such as /new-arrivals or /shop.">
                <input id="ann-button-link" value={draft.buttonLink} maxLength={300} onChange={(e) => update('buttonLink', e.target.value)} placeholder="/new-arrivals" className={inputClassName} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="What to announce"
              description={`Up to ${MAX_ANNOUNCEMENT_ITEMS} lines, shown in this order. Keep it short: two to four works best on phones.`}
            />

            {draft.items.length === 0 && (
              <p className="rounded-lg border border-dashed border-field p-4 text-sm text-muted">
                Nothing added yet. The popup will show only the title, text and button.
              </p>
            )}

            <ul className="space-y-4">
              {draft.items.map((item, index) => {
                const meta = TYPE_META[item.type]
                const problem = submitted ? itemError(item) : undefined
                return (
                  <li key={item.id} className={cn('rounded-xl border p-4', problem ? 'border-red-300' : 'border-line')}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e6f0ec]">
                          <meta.icon className="h-4 w-4 text-pine" />
                        </span>
                        <label htmlFor={`type-${item.id}`} className="sr-only">
                          Type
                        </label>
                        <select
                          id={`type-${item.id}`}
                          value={item.type}
                          onChange={(e) => updateItem(item.id, { type: e.target.value as AnnouncementItemType })}
                          className={cn(inputClassName, 'w-auto')}
                        >
                          {(Object.keys(TYPE_META) as AnnouncementItemType[]).map((type) => (
                            <option key={type} value={type}>
                              {TYPE_META[type].label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" icon={ArrowUp} onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label="Move up" />
                        <Button variant="ghost" size="sm" icon={ArrowDown} onClick={() => moveItem(index, 1)} disabled={index === draft.items.length - 1} aria-label="Move down" />
                        <Button variant="ghost" size="sm" icon={Trash2} onClick={() => removeItem(item.id)} className="text-red-600 hover:bg-red-50 hover:text-red-700">
                          Remove
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-muted">{meta.hint}</p>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {item.type === 'product' ? (
                        <>
                          <Field label="Product" htmlFor={`product-${item.id}`} required>
                            <select
                              id={`product-${item.id}`}
                              value={item.productId}
                              onChange={(e) => updateItem(item.id, { productId: e.target.value })}
                              className={inputClassName}
                            >
                              <option value="">Choose a product</option>
                              {item.productId && !productName(item.productId) && <option value={item.productId}>Product no longer available</option>}
                              {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                  {product.name.trim()}
                                  {product.isActive ? '' : ' (inactive, will not show)'}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Small label" htmlFor={`title-${item.id}`} hint='Shown above the product name. Default: "New product".'>
                            <input id={`title-${item.id}`} value={item.title} maxLength={80} onChange={(e) => updateItem(item.id, { title: e.target.value })} placeholder="New product" className={inputClassName} />
                          </Field>
                        </>
                      ) : (
                        <>
                          <Field label="Title" htmlFor={`title-${item.id}`} required>
                            <input id={`title-${item.id}`} value={item.title} maxLength={80} onChange={(e) => updateItem(item.id, { title: e.target.value })} className={inputClassName} />
                          </Field>
                          {item.type === 'promo' && (
                            <Field label="Promo code" htmlFor={`promo-${item.id}`} required hint="Pick one of your codes or type it. Make sure the code is active in Promo Codes.">
                              <input
                                id={`promo-${item.id}`}
                                list={`promo-list-${item.id}`}
                                value={item.promoCode}
                                maxLength={40}
                                onChange={(e) => updateItem(item.id, { promoCode: e.target.value.toUpperCase() })}
                                className={cn(inputClassName, 'font-mono uppercase')}
                              />
                              <datalist id={`promo-list-${item.id}`}>
                                {promos.filter((promo) => promo.isActive).map((promo) => (
                                  <option key={promo.id} value={promo.code} />
                                ))}
                              </datalist>
                            </Field>
                          )}
                          {item.type === 'event' && (
                            <Field label="Date and place" htmlFor={`date-${item.id}`} hint='Free text, for example "12 December, Tunis".'>
                              <input id={`date-${item.id}`} value={item.date} maxLength={60} onChange={(e) => updateItem(item.id, { date: e.target.value })} className={inputClassName} />
                            </Field>
                          )}
                          <Field label="Text" htmlFor={`text-${item.id}`} className="sm:col-span-2" hint={`${item.text.length}/200`}>
                            <textarea id={`text-${item.id}`} value={item.text} maxLength={200} rows={2} onChange={(e) => updateItem(item.id, { text: e.target.value })} className={inputClassName} />
                          </Field>
                          <Field label="Link (optional)" htmlFor={`link-${item.id}`} className="sm:col-span-2" hint="Where tapping this line goes, e.g. /community or /category/lab-coats.">
                            <input id={`link-${item.id}`} value={item.link} maxLength={300} onChange={(e) => updateItem(item.id, { link: e.target.value })} className={inputClassName} />
                          </Field>
                        </>
                      )}
                    </div>
                    {problem && <p className="mt-3 text-xs text-red-600">{problem}</p>}
                  </li>
                )
              })}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              {(Object.keys(TYPE_META) as AnnouncementItemType[]).map((type) => (
                <Button
                  key={type}
                  variant="secondary"
                  size="sm"
                  icon={Plus}
                  disabled={draft.items.length >= MAX_ANNOUNCEMENT_ITEMS}
                  onClick={() => setDraft((d) => ({ ...d, items: [...d.items, newItem(type)] }))}
                >
                  {TYPE_META[type].label}
                </Button>
              ))}
            </div>
          </Card>
        </div>

        {/* Preview */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <p className="text-sm font-medium text-ink">Preview</p>
              {draft.enabled ? <Badge tone="green">On</Badge> : <Badge tone="slate">Hidden</Badge>}
            </div>
            <div className={cn('bg-[#f6f7f4] p-4', !draft.enabled && 'opacity-50')}>
              <div className="overflow-hidden rounded-[24px] bg-white shadow-lg">
                <div className="bg-ink px-5 pb-5 pt-6">
                  {draft.eyebrow && <p className="text-[11px] uppercase tracking-[0.2em] text-sage">{draft.eyebrow}</p>}
                  <p className="mt-2 text-2xl leading-[1.1] tracking-[-0.04em] text-white">{draft.title || 'Title'}</p>
                  {draft.text && <p className="mt-2 text-[13px] leading-5 text-white/75">{draft.text}</p>}
                </div>
                <div className="space-y-3.5 px-5 py-5">
                  {draft.items.map((item) => {
                    const Icon = TYPE_META[item.type].icon
                    return (
                      <div key={item.id} className="flex items-start gap-3">
                        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#e6f0ec]">
                          <Icon className="h-4 w-4 text-pine" />
                        </span>
                        <span className="min-w-0 text-sm text-ink">
                          {item.type === 'product' ? (
                            <>
                              <span className="block text-[10px] uppercase tracking-[0.14em] text-moss">{item.title || 'New product'}</span>
                              {productName(item.productId)?.trim() || 'Choose a product'}
                              <span className="block text-xs text-muted">With its photo and price</span>
                            </>
                          ) : (
                            <>
                              {item.title || 'Title'}
                              {item.type === 'event' && item.date && <span className="block text-xs text-moss">{item.date}</span>}
                              {item.text && <span className="block text-xs leading-5 text-muted">{item.text}</span>}
                              {item.type === 'promo' && item.promoCode && (
                                <span className="mt-1.5 inline-block rounded-full border border-dashed border-pine bg-[#edf7f2] px-3 py-1 font-mono text-xs text-pine">
                                  {item.promoCode} · Copy code
                                </span>
                              )}
                            </>
                          )}
                        </span>
                      </div>
                    )
                  })}
                  {draft.buttonLabel && (
                    <div className="flex h-11 items-center justify-center rounded-full bg-ink text-sm text-white">{draft.buttonLabel}</div>
                  )}
                  <div className="flex h-11 items-center justify-center rounded-full border border-field text-sm text-ink">Keep browsing</div>
                </div>
              </div>
            </div>
            <p className="border-t border-line px-5 py-3 text-xs leading-5 text-muted">
              A simplified preview. On phones the popup slides up from the bottom of the screen.
            </p>
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}
