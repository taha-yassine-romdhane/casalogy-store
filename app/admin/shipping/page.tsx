"use client"

import { useCallback, useEffect, useState } from 'react'
import { Truck } from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Field,
  LoadingState,
  PageContainer,
  PageHeader,
  inputClassName,
  useToast,
} from '@/components/admin/ui'
import { DEFAULT_SHIPPING, isFreeShipping, sanitizeShipping, shippingBannerText, shippingCostFor } from '@/lib/shipping'

const money = (value: number) => `${value.toFixed(2)} TND`
const EXAMPLES = [50, 150, 250]

export default function ShippingSettingsPage() {
  const toast = useToast()
  const [fee, setFee] = useState('')
  const [threshold, setThreshold] = useState('')
  const [freeEnabled, setFreeEnabled] = useState(true)
  const [saved, setSaved] = useState(DEFAULT_SHIPPING)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const apply = (settings: typeof DEFAULT_SHIPPING) => {
    setSaved(settings)
    setFee(String(settings.fee))
    setFreeEnabled(settings.freeThreshold > 0)
    setThreshold(String(settings.freeThreshold > 0 ? settings.freeThreshold : DEFAULT_SHIPPING.freeThreshold))
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/settings?keys=shipping', { cache: 'no-store' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to load the delivery settings')
      apply(data.shipping ? sanitizeShipping(data.shipping) : DEFAULT_SHIPPING)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the delivery settings')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const feeNumber = parseFloat(fee.replace(',', '.'))
  const thresholdNumber = parseFloat(threshold.replace(',', '.'))
  const feeError = !Number.isFinite(feeNumber) || feeNumber < 0 ? 'Enter a price of 0 or more.' : undefined
  const thresholdError =
    freeEnabled && (!Number.isFinite(thresholdNumber) || thresholdNumber <= 0) ? 'Enter an amount above 0.' : undefined

  const draft = {
    fee: feeError ? saved.fee : Math.round(feeNumber * 100) / 100,
    freeThreshold: freeEnabled ? (thresholdError ? saved.freeThreshold : Math.round(thresholdNumber * 100) / 100) : 0,
  }
  const dirty = draft.fee !== saved.fee || draft.freeThreshold !== saved.freeThreshold

  const save = async () => {
    if (feeError || thresholdError || saving) return
    setSaving(true)
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'shipping', value: draft }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Failed to save')
      apply(draft)
      toast.success('Delivery price saved', 'The store shows the new price straight away. Existing orders keep the price they were placed with.')
    } catch (err) {
      toast.error('Could not save the delivery price', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading delivery settings…" />
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState title="Could not load the delivery settings" message={error} onRetry={load} />
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title="Shipping"
        description="The delivery price customers pay, and when delivery is free. Used in the cart, at checkout and on every new order."
        actions={
          <>
            {dirty && <span className="text-sm text-amber-700">Unsaved changes</span>}
            <Button variant="secondary" onClick={() => apply(saved)} disabled={!dirty || saving}>
              Discard
            </Button>
            <Button onClick={save} loading={saving} disabled={!dirty || !!feeError || !!thresholdError}>
              Save
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Delivery price" description="One flat price for every order, anywhere in Tunisia." />
          <div className="space-y-5">
            <Field label="Delivery price (TND)" htmlFor="shipping-fee" required error={feeError} hint="Set 0 to make delivery free on every order.">
              <input
                id="shipping-fee"
                type="text"
                inputMode="decimal"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className={inputClassName}
              />
            </Field>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-[#f6f7f4] p-3">
              <input
                type="checkbox"
                checked={freeEnabled}
                onChange={(e) => setFreeEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#385f58]"
              />
              <span>
                <span className="block text-sm font-medium text-ink">Offer free delivery above an order amount</span>
                <span className="mt-0.5 block text-xs text-muted">Switch off to charge the delivery price on every order.</span>
              </span>
            </label>

            {freeEnabled && (
              <Field
                label="Free delivery from (TND)"
                htmlFor="shipping-threshold"
                required
                error={thresholdError}
                hint="Counted on the products total, before any promo code."
              >
                <input
                  id="shipping-threshold"
                  type="text"
                  inputMode="decimal"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className={inputClassName}
                />
              </Field>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="What customers will see" description="Updates as you type. Nothing changes in the store until you save." />
          <div className="rounded-lg bg-ink px-4 py-2 text-center text-xs text-white">{shippingBannerText(draft)}</div>
          <p className="mt-2 text-xs text-muted">The bar at the top of every page.</p>

          <dl className="mt-5 divide-y divide-line rounded-lg border border-line text-sm">
            {EXAMPLES.map((subtotal) => (
              <div key={subtotal} className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-muted">Order of {money(subtotal)}</dt>
                <dd className="text-right font-medium text-ink">
                  {isFreeShipping(subtotal, draft) ? 'Free delivery' : `+ ${money(shippingCostFor(subtotal, draft))}`}
                  <span className="block text-xs font-normal text-muted">
                    Customer pays {money(subtotal + shippingCostFor(subtotal, draft))}
                  </span>
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
            <Truck className="mt-0.5 h-4 w-4 flex-shrink-0 text-pine" />
            The delivery price is added to the order total, which is the amount collected in cash on delivery. Profit in
            Analytics is calculated without it.
          </p>
        </Card>
      </div>
    </PageContainer>
  )
}
