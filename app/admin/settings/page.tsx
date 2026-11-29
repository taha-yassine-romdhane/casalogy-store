"use client"

import { useState } from 'react'
import { Bell, CreditCard, Eye, EyeOff, Info, Store, Truck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, CardHeader, Field, PageContainer, PageHeader, inputClassName } from '@/components/admin/ui'
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '@/lib/shipping'

/* ---------------------------------------------------------------------------
 * NOTE: This page is not connected. /api/admin/settings exists, but nothing in
 * the storefront, checkout or emails reads what it stores, so saving here would
 * change nothing. The form is shown read-only (inside a disabled <fieldset>)
 * with example values. Real delivery pricing comes from lib/shipping.ts.
 * ------------------------------------------------------------------------- */

type TabId = 'store' | 'payment' | 'shipping' | 'notifications'

interface StoreSettings {
  storeName: string
  storeDescription: string
  storeUrl: string
  contactEmail: string
  contactPhone: string
  address: string
  city: string
  country: string
  currency: string
  timezone: string
}

interface PaymentSettings {
  cashOnDelivery: boolean
  bankTransferEnabled: boolean
  bankTransferDetails: string
  stripeEnabled: boolean
  stripePublicKey: string
  stripeSecretKey: string
  paypalEnabled: boolean
  paypalClientId: string
  paypalSecret: string
}

interface ShippingSettings {
  freeShippingThreshold: number
  standardShipping: number
  expressShipping: number
  standardDeliveryDays: string
  expressDeliveryDays: string
}

interface NotificationSettings {
  emailNotifications: boolean
  orderUpdates: boolean
  stockAlerts: boolean
  customerMessages: boolean
  studentVerifications: boolean
}

const INITIAL_STORE: StoreSettings = {
  storeName: 'Casalogy',
  storeDescription: 'Professional medical wear for healthcare professionals and students in Tunisia.',
  storeUrl: 'https://casalogy.tn',
  contactEmail: 'contact@casalogy.tn',
  contactPhone: '+216 00 000 000',
  address: '',
  city: 'Tunis',
  country: 'Tunisia',
  currency: 'TND',
  timezone: 'Africa/Tunis',
}

const INITIAL_PAYMENT: PaymentSettings = {
  cashOnDelivery: true,
  bankTransferEnabled: false,
  bankTransferDetails: '',
  stripeEnabled: false,
  stripePublicKey: '',
  stripeSecretKey: '',
  paypalEnabled: false,
  paypalClientId: '',
  paypalSecret: '',
}

const INITIAL_SHIPPING: ShippingSettings = {
  freeShippingThreshold: 150,
  standardShipping: 7,
  expressShipping: 12,
  standardDeliveryDays: '2–4',
  expressDeliveryDays: '1–2',
}

const INITIAL_NOTIFICATIONS: NotificationSettings = {
  emailNotifications: true,
  orderUpdates: true,
  stockAlerts: true,
  customerMessages: true,
  studentVerifications: true,
}

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'store', label: 'Store', icon: Store },
  { id: 'payment', label: 'Payment', icon: CreditCard },
  { id: 'shipping', label: 'Shipping', icon: Truck },
  { id: 'notifications', label: 'Notifications', icon: Bell },
]

const NOTIFICATION_ITEMS: { key: keyof NotificationSettings; label: string; description: string }[] = [
  { key: 'emailNotifications', label: 'Email notifications', description: 'Master switch for all admin email notifications.' },
  { key: 'orderUpdates', label: 'New orders & status changes', description: 'Get notified when an order is placed, paid, shipped or cancelled.' },
  { key: 'stockAlerts', label: 'Low stock alerts', description: 'Receive an alert when a variant drops below its low-stock threshold.' },
  { key: 'customerMessages', label: 'Customer messages', description: 'Get notified when a customer sends a message from the contact form.' },
  { key: 'studentVerifications', label: 'Student verification requests', description: 'Get notified when a student submits documents for verification.' },
]

function PreviewNotice() {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900" role="status">
      <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
      <div className="text-sm">
        <p className="font-semibold">Not connected yet</p>
        <p className="mt-0.5 text-amber-800">
          This page cannot be edited or saved. The fields show example values, not what the store uses: the storefront,
          checkout and emails do not read any setting from this page.
        </p>
      </div>
    </div>
  )
}

function Toggle({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
  badge,
}: {
  id: string
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
  badge?: React.ReactNode
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex items-start justify-between gap-4 rounded-lg border border-line p-4',
        disabled && 'opacity-60',
      )}
    >
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-ink">{label}</span>
          {badge}
        </span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-field text-ink focus:ring-pine"
      />
    </label>
  )
}

function SecretInput({
  id,
  value,
  onChange,
  placeholder,
  revealed,
  onToggle,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  revealed: boolean
  onToggle: () => void
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type={revealed ? 'text' : 'password'}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${inputClassName} pr-10 font-mono`}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={revealed ? 'Hide secret' : 'Show secret'}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-subtle hover:bg-mist hover:text-ink"
      >
        {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}

const money = (n: number) => `${(Number.isFinite(n) ? n : 0).toFixed(2)} TND`

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>('store')
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})

  const [store, setStore] = useState<StoreSettings>(INITIAL_STORE)
  const [payment, setPayment] = useState<PaymentSettings>(INITIAL_PAYMENT)
  const [shipping, setShipping] = useState<ShippingSettings>(INITIAL_SHIPPING)
  const [notifications, setNotifications] = useState<NotificationSettings>(INITIAL_NOTIFICATIONS)

  const updateStore = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => {
    setStore((s) => ({ ...s, [key]: value }))
  }
  const updatePayment = <K extends keyof PaymentSettings>(key: K, value: PaymentSettings[K]) => {
    setPayment((s) => ({ ...s, [key]: value }))
  }
  const updateShipping = <K extends keyof ShippingSettings>(key: K, value: ShippingSettings[K]) => {
    setShipping((s) => ({ ...s, [key]: value }))
  }
  const updateNotifications = (key: keyof NotificationSettings, value: boolean) => {
    setNotifications((s) => ({ ...s, [key]: value }))
  }

  const toggleReveal = (key: string) => setRevealed((r) => ({ ...r, [key]: !r[key] }))

  const numberValue = (raw: string) => {
    const n = parseFloat(raw)
    return Number.isFinite(n) ? n : 0
  }

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        description="Store details, payment methods, shipping rates and admin notifications."
        actions={<Badge tone="amber">Not connected yet</Badge>}
      />

      <PreviewNotice />

      {/* Tabs */}
      <div className="mb-6 overflow-x-auto border-b border-line">
        <nav className="-mb-px flex gap-6" aria-label="Settings sections">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors',
                  active ? 'border-ink text-ink' : 'border-transparent text-muted hover:border-field hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Read-only: a disabled fieldset disables every input inside it. */}
      <fieldset disabled className="m-0 min-w-0 space-y-6 border-0 p-0 [&_label]:cursor-not-allowed">
      {/* Store */}
      {activeTab === 'store' && (
        <div className="space-y-6">
          <Card>
            <CardHeader title="Store identity" description="Shown in the storefront header, emails and invoices." />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Store name" htmlFor="st-name" required>
                <input id="st-name" type="text" value={store.storeName} onChange={(e) => updateStore('storeName', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Store URL" htmlFor="st-url" required>
                <input id="st-url" type="url" value={store.storeUrl} onChange={(e) => updateStore('storeUrl', e.target.value)} placeholder="https://" className={inputClassName} />
              </Field>
              <Field label="Description" htmlFor="st-desc" className="sm:col-span-2">
                <textarea id="st-desc" rows={3} value={store.storeDescription} onChange={(e) => updateStore('storeDescription', e.target.value)} className={`${inputClassName} resize-y`} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Contact" description="Public contact details shown on the storefront." />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Contact email" htmlFor="st-email" required>
                <input id="st-email" type="email" value={store.contactEmail} onChange={(e) => updateStore('contactEmail', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Contact phone" htmlFor="st-phone">
                <input id="st-phone" type="tel" value={store.contactPhone} onChange={(e) => updateStore('contactPhone', e.target.value)} className={inputClassName} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Location & locale" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Address" htmlFor="st-address" className="sm:col-span-2">
                <input id="st-address" type="text" value={store.address} onChange={(e) => updateStore('address', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="City" htmlFor="st-city">
                <input id="st-city" type="text" value={store.city} onChange={(e) => updateStore('city', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Country" htmlFor="st-country">
                <input id="st-country" type="text" value={store.country} onChange={(e) => updateStore('country', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Currency" htmlFor="st-currency" hint="All prices in the admin are shown in this currency.">
                <select id="st-currency" value={store.currency} onChange={(e) => updateStore('currency', e.target.value)} className={inputClassName}>
                  <option value="TND">TND — Tunisian dinar</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="USD">USD — US dollar</option>
                </select>
              </Field>
              <Field label="Timezone" htmlFor="st-tz">
                <select id="st-tz" value={store.timezone} onChange={(e) => updateStore('timezone', e.target.value)} className={inputClassName}>
                  <option value="Africa/Tunis">Africa/Tunis (UTC+1)</option>
                  <option value="Europe/Paris">Europe/Paris</option>
                  <option value="UTC">UTC</option>
                </select>
              </Field>
            </div>
          </Card>
        </div>
      )}

      {/* Payment */}
      {activeTab === 'payment' && (
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Payment methods"
              description="Checkout currently offers cash on delivery only. These switches do not change that."
            />
            <div className="space-y-3">
              <Toggle
                id="pay-cod"
                label="Cash on delivery"
                description="Customer pays the courier when the order is delivered."
                checked={payment.cashOnDelivery}
                onChange={(v) => updatePayment('cashOnDelivery', v)}
              />
              <Toggle
                id="pay-bank"
                label="Bank transfer"
                description="Show your bank details at checkout; mark the order paid manually once the transfer arrives."
                checked={payment.bankTransferEnabled}
                onChange={(v) => updatePayment('bankTransferEnabled', v)}
              />
              {payment.bankTransferEnabled && (
                <Field label="Bank details shown to customers" htmlFor="pay-bank-details" className="pl-4">
                  <textarea
                    id="pay-bank-details"
                    rows={3}
                    value={payment.bankTransferDetails}
                    onChange={(e) => updatePayment('bankTransferDetails', e.target.value)}
                    placeholder="Bank name, account holder, RIB / IBAN…"
                    className={`${inputClassName} resize-y`}
                  />
                </Field>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Stripe" description="Card payments." actions={<Badge tone={payment.stripeEnabled ? 'green' : 'slate'}>{payment.stripeEnabled ? 'Enabled' : 'Disabled'}</Badge>} />
            <div className="space-y-4">
              <Toggle id="pay-stripe" label="Enable Stripe" checked={payment.stripeEnabled} onChange={(v) => updatePayment('stripeEnabled', v)} />
              <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2', !payment.stripeEnabled && 'opacity-60')}>
                <Field label="Publishable key" htmlFor="stripe-pk">
                  <input
                    id="stripe-pk"
                    type="text"
                    value={payment.stripePublicKey}
                    onChange={(e) => updatePayment('stripePublicKey', e.target.value)}
                    placeholder="pk_live_…"
                    disabled={!payment.stripeEnabled}
                    className={`${inputClassName} font-mono`}
                  />
                </Field>
                <Field label="Secret key" htmlFor="stripe-sk" hint="Never shared with the browser once saved.">
                  <SecretInput
                    id="stripe-sk"
                    value={payment.stripeSecretKey}
                    onChange={(v) => updatePayment('stripeSecretKey', v)}
                    placeholder="sk_live_…"
                    revealed={Boolean(revealed.stripe)}
                    onToggle={() => toggleReveal('stripe')}
                  />
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="PayPal" actions={<Badge tone={payment.paypalEnabled ? 'green' : 'slate'}>{payment.paypalEnabled ? 'Enabled' : 'Disabled'}</Badge>} />
            <div className="space-y-4">
              <Toggle id="pay-paypal" label="Enable PayPal" checked={payment.paypalEnabled} onChange={(v) => updatePayment('paypalEnabled', v)} />
              <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2', !payment.paypalEnabled && 'opacity-60')}>
                <Field label="Client ID" htmlFor="paypal-id">
                  <input
                    id="paypal-id"
                    type="text"
                    value={payment.paypalClientId}
                    onChange={(e) => updatePayment('paypalClientId', e.target.value)}
                    disabled={!payment.paypalEnabled}
                    className={`${inputClassName} font-mono`}
                  />
                </Field>
                <Field label="Client secret" htmlFor="paypal-secret">
                  <SecretInput
                    id="paypal-secret"
                    value={payment.paypalSecret}
                    onChange={(v) => updatePayment('paypalSecret', v)}
                    revealed={Boolean(revealed.paypal)}
                    onToggle={() => toggleReveal('paypal')}
                  />
                </Field>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Shipping */}
      {activeTab === 'shipping' && (
        <Card className="border-[#cae1d6] bg-[#edf7f2]">
          <CardHeader
            title="Delivery pricing in use today"
            description="This is what customers are charged in the cart and at checkout. It is fixed in the store's code; the fields below do not change it."
          />
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Delivery fee</dt>
              <dd className="text-lg font-semibold text-ink">{money(SHIPPING_FEE)}</dd>
            </div>
            <div>
              <dt className="text-muted">Free delivery from</dt>
              <dd className="text-lg font-semibold text-ink">{money(FREE_SHIPPING_THRESHOLD)}</dd>
            </div>
          </dl>
        </Card>
      )}
      {activeTab === 'shipping' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Shipping rates (example, not in use)" description="Planned editable rates, in TND. Express delivery does not exist in the store yet." />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Free shipping from" htmlFor="sh-free" hint="Orders at or above this subtotal ship for free. Set 0 to disable.">
                <div className="relative">
                  <input
                    id="sh-free"
                    type="number"
                    min={0}
                    step="0.01"
                    value={shipping.freeShippingThreshold}
                    onChange={(e) => updateShipping('freeShippingThreshold', numberValue(e.target.value))}
                    className={`${inputClassName} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">TND</span>
                </div>
              </Field>
              <div className="hidden sm:block" />
              <Field label="Standard delivery" htmlFor="sh-standard">
                <div className="relative">
                  <input
                    id="sh-standard"
                    type="number"
                    min={0}
                    step="0.01"
                    value={shipping.standardShipping}
                    onChange={(e) => updateShipping('standardShipping', numberValue(e.target.value))}
                    className={`${inputClassName} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">TND</span>
                </div>
              </Field>
              <Field label="Standard delivery time" htmlFor="sh-standard-days" hint="Shown to customers, e.g. 2–4 business days.">
                <input id="sh-standard-days" type="text" value={shipping.standardDeliveryDays} onChange={(e) => updateShipping('standardDeliveryDays', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Express delivery" htmlFor="sh-express">
                <div className="relative">
                  <input
                    id="sh-express"
                    type="number"
                    min={0}
                    step="0.01"
                    value={shipping.expressShipping}
                    onChange={(e) => updateShipping('expressShipping', numberValue(e.target.value))}
                    className={`${inputClassName} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">TND</span>
                </div>
              </Field>
              <Field label="Express delivery time" htmlFor="sh-express-days">
                <input id="sh-express-days" type="text" value={shipping.expressDeliveryDays} onChange={(e) => updateShipping('expressDeliveryDays', e.target.value)} className={inputClassName} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Example summary" description="Built from the example rates, not from real checkout prices." />
            <dl className="divide-y divide-line text-sm">
              <div className="flex flex-wrap justify-between gap-x-4 py-2">
                <dt className="text-muted">Standard ({shipping.standardDeliveryDays || '—'} days)</dt>
                <dd className="font-medium text-ink">{money(shipping.standardShipping)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 py-2">
                <dt className="text-muted">Express ({shipping.expressDeliveryDays || '—'} days)</dt>
                <dd className="font-medium text-ink">{money(shipping.expressShipping)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 py-2">
                <dt className="text-muted">Free shipping</dt>
                <dd className="font-medium text-ink">
                  {shipping.freeShippingThreshold > 0 ? `from ${money(shipping.freeShippingThreshold)}` : 'Disabled'}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      )}

      {/* Notifications */}
      {activeTab === 'notifications' && (
        <Card>
          <CardHeader title="Admin email notifications" description="Planned switches for admin emails. They do not turn any email on or off yet." />
          <div className="space-y-3">
            {NOTIFICATION_ITEMS.map((item) => (
              <Toggle
                key={item.key}
                id={`notif-${item.key}`}
                label={item.label}
                description={item.description}
                checked={notifications[item.key]}
                disabled={item.key !== 'emailNotifications' && !notifications.emailNotifications}
                onChange={(v) => updateNotifications(item.key, v)}
              />
            ))}
          </div>
        </Card>
      )}
      </fieldset>
    </PageContainer>
  )
}
