import type { Metadata } from 'next'
import Link from 'next/link'
import { Banknote, Clock, MapPin, PackageCheck, Truck } from 'lucide-react'
import { getShippingSettings } from '@/lib/store-config'
import { WhatsAppButton } from '@/components/ui/whatsapp-button'

export const metadata: Metadata = {
  title: 'Shipping & delivery | Casalogy',
  description: 'Delivery price, delivery time and how cash on delivery works for Casalogy orders in Tunisia.',
}

// The price comes from the admin settings and must always be current
export const dynamic = 'force-dynamic'

const tnd = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(2)} TND`

export default async function ShippingPage() {
  const shipping = await getShippingSettings()
  const alwaysFree = shipping.fee === 0
  const hasFreeThreshold = !alwaysFree && shipping.freeThreshold > 0

  const facts = [
    {
      icon: Truck,
      title: alwaysFree ? 'Free delivery' : `${tnd(shipping.fee)} delivery`,
      text: alwaysFree
        ? 'Delivery is free on every order, anywhere in Tunisia.'
        : 'One flat price for every order, anywhere in Tunisia.',
    },
    ...(hasFreeThreshold
      ? [
          {
            icon: PackageCheck,
            title: `Free from ${tnd(shipping.freeThreshold)}`,
            text: `Orders of ${tnd(shipping.freeThreshold)} or more are delivered free.`,
          },
        ]
      : []),
    { icon: Clock, title: 'Ships within 48 hours', text: 'We prepare and hand your order to our delivery partner within 48 hours.' },
    { icon: Banknote, title: 'Cash on delivery', text: 'No card needed. You pay in cash when your order arrives.' },
  ]

  const steps = [
    { title: 'You place your order', text: 'Your items are reserved for you straight away.' },
    { title: 'We confirm by phone', text: 'We may call the number you gave to confirm the address and the order.' },
    { title: 'We ship within 48 hours', text: 'Personalized items (logo or embroidery) can take a little longer.' },
    { title: 'You pay on delivery', text: 'Pay the total shown at checkout, in cash, to the delivery person.' },
  ]

  return (
    <div className="bg-paper">
      <section className="border-b border-[#e3e5e2] bg-[#f6f7f5]">
        <div className="mx-auto max-w-[1100px] px-4 py-10 lg:px-8 lg:py-14">
          <p className="text-xs uppercase tracking-[0.14em] text-[#64736c]">Delivery across Tunisia</p>
          <h1 className="mt-3 text-4xl font-normal leading-10 tracking-[-0.045em] text-ink lg:text-5xl lg:leading-none">Shipping &amp; delivery</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
            {alwaysFree
              ? 'Delivery is free on every order.'
              : hasFreeThreshold
                ? `Delivery costs ${tnd(shipping.fee)}, and it is free on orders of ${tnd(shipping.freeThreshold)} or more.`
                : `Delivery costs ${tnd(shipping.fee)} on every order.`}{' '}
            The delivery price is always shown in your cart and at checkout before you order.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1100px] px-4 py-10 lg:px-8 lg:py-14">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-[#e0e2dd] bg-white p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e6f0ec]">
                <Icon className="h-4 w-4 text-pine" />
              </span>
              <h2 className="mt-4 text-base font-normal text-ink">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
            </li>
          ))}
        </ul>

        <section className="mt-14 border-t border-[#dfe1dc] pt-12" aria-labelledby="how-title">
          <p className="text-xs uppercase tracking-[0.16em] text-moss">From order to doorstep</p>
          <h2 id="how-title" className="mt-3 text-3xl font-normal leading-10 tracking-[-0.04em] text-ink lg:text-4xl">
            How delivery works
          </h2>
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-[#e0e2dd] bg-white p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-sm text-white">{index + 1}</span>
                <h3 className="mt-4 text-base font-normal text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14 grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl bg-[#edf3ef] p-6">
            <p className="flex items-center gap-2 text-sm text-ink">
              <MapPin className="h-4 w-4 text-pine" /> Where we deliver
            </p>
            <p className="mt-3 text-sm leading-6 text-muted">
              We deliver to all 24 governorates of Tunisia, at the same price everywhere. We do not deliver outside Tunisia
              at the moment.
            </p>
          </div>
          <div className="rounded-2xl bg-[#edf3ef] p-6">
            <p className="flex items-center gap-2 text-sm text-ink">
              <PackageCheck className="h-4 w-4 text-pine" /> Wrong size?
            </p>
            <p className="mt-3 text-sm leading-6 text-muted">
              Exchanges are easy. See{' '}
              <Link href="/returns" className="text-ink underline underline-offset-2">
                returns &amp; exchanges
              </Link>{' '}
              or check the{' '}
              <Link href="/size-guide" className="text-ink underline underline-offset-2">
                size guide
              </Link>{' '}
              before you order.
            </p>
          </div>
        </section>

        <section className="mt-14 rounded-[24px] bg-ink px-6 py-10 text-white lg:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-sage">Question about a delivery?</p>
              <h2 className="mt-2 text-3xl font-normal tracking-[-0.03em]">We are here to help.</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/75">Send us your order number and we will check where it is.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <WhatsAppButton message="Hello! I have a question about my delivery." className="border-transparent bg-white hover:bg-mint">
                Chat on WhatsApp
              </WhatsAppButton>
              <Link
                href="/contact"
                className="flex items-center justify-center rounded-full border border-white/50 px-5 py-3 text-sm text-white transition-colors hover:bg-white/10"
              >
                Contact us
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
