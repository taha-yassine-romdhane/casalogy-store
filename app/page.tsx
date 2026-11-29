import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { cn } from '@/lib/utils'
import { categoryScope, getProductCards, ProductCardData } from '@/lib/product-cards'
import { freeShippingCondition } from '@/lib/shipping'
import { getShippingSettings } from '@/lib/store-config'
import { ProductCard } from '@/components/product/product-card'
import { NewsletterForm } from '@/components/layout/newsletter-form'

// Content comes from the database and changes without a redeploy
export const dynamic = 'force-dynamic'

const HERO_DEFAULTS = {
  title: 'Feel good through every shift.',
  subtitle:
    'Comfort-first scrubs and lab coats made locally for medical students and healthcare professionals who do their best work every day.',
  buttonText: 'Shop the collection',
  buttonLink: '/shop',
  mediaType: 'image',
  mediaUrl: '/hero-team.jpg',
}

/** Small line above each collection title; anything not listed gets the default. */
const COLLECTION_EYEBROWS: Record<string, string> = {
  'lab-coats': 'Professional essentials',
  'fmt-product': 'Designed by doctors',
  'women-scrubs': 'Made to move',
  'sporty-scrubs': 'All-day performance',
  'hijebi-scrubs': 'Modest by design',
  'basic-scrubs': 'Everyday essentials',
  underscrubs: 'Layer up',
  accessories: 'The finishing touches',
}

const TRUST_POINTS = [
  { title: 'Made in Tunisia', text: 'Supporting local craftsmanship' },
  { title: 'Easy exchanges', text: 'Simple, helpful support' },
]

interface Collection {
  slug: string
  title: string
  description: string | null
  image: string | null
  products: ProductCardData[]
}

async function getHero() {
  const hero = await prisma.heroSection.findFirst({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } })
  if (!hero) return HERO_DEFAULTS
  const gallery = Array.isArray(hero.mediaUrls) ? (hero.mediaUrls as unknown[]).filter((u): u is string => typeof u === 'string') : []
  return {
    title: hero.title || HERO_DEFAULTS.title,
    subtitle: hero.subtitle || HERO_DEFAULTS.subtitle,
    buttonText: hero.buttonText || HERO_DEFAULTS.buttonText,
    buttonLink: hero.buttonLink || HERO_DEFAULTS.buttonLink,
    mediaType: hero.mediaType || 'image',
    mediaUrl: hero.mediaUrl || gallery[0] || HERO_DEFAULTS.mediaUrl,
  }
}

/** The collections the admin features on the home page, with their products. */
async function getCollections(): Promise<Collection[]> {
  const featured = await prisma.featuredCategory.findMany({
    where: { isActive: true, category: { isActive: true } },
    orderBy: { sortOrder: 'asc' },
    include: { category: true },
  })

  const collections = await Promise.all(
    featured.map(async (entry) => {
      const scope = await categoryScope(entry.category.slug)
      const products = scope ? await getProductCards(scope.where) : []
      return {
        slug: entry.category.slug,
        title: entry.title || entry.category.name,
        description: entry.description || entry.category.description,
        image: entry.imageUrl || entry.category.image || products.find((p) => p.mainImage)?.mainImage || null,
        products,
      }
    }),
  )
  return collections.filter((collection) => collection.products.length > 0)
}

export default async function Home() {
  const [shipping, hero, collections] = await Promise.all([
    getShippingSettings(),
    getHero().catch(() => HERO_DEFAULTS),
    getCollections().catch((error) => {
      console.error('Error loading home collections:', error)
      return [] as Collection[]
    }),
  ])

  return (
    <div className="overflow-x-clip bg-paper">
      {/* Hero */}
      <section className="p-3 lg:p-7">
        <div className="relative flex min-h-[620px] items-end overflow-hidden rounded-[28px] bg-[#293b38] lg:min-h-[680px] lg:items-center">
          {hero.mediaType === 'video' ? (
            <video src={hero.mediaUrl} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <Image src={hero.mediaUrl} alt="" fill priority sizes="100vw" className="object-cover object-[70%_center]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#17211f] via-[#17211f]/80 to-[#17211f]/30 lg:to-transparent" />

          <div className="relative w-full px-6 py-12 lg:px-24">
            <div className="max-w-[640px]">
              <p className="text-xs uppercase tracking-[2.4px] text-sage">Designed and made in Tunisia</p>
              <h1 className="mt-5 break-words text-[40px] font-normal leading-[1.02] tracking-[-0.05em] text-white min-[400px]:text-[44px] lg:text-[72px] lg:leading-[0.98] lg:tracking-[-3.96px]">
                {hero.title}
              </h1>
              <p className="mt-6 max-w-[576px] text-base leading-7 text-white/80 lg:text-lg">{hero.subtitle}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={hero.buttonLink}
                  className="flex h-12 items-center justify-center gap-3 rounded-full bg-white px-7 text-sm text-ink transition-colors hover:bg-mint"
                >
                  {hero.buttonText} <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/size-guide"
                  className="flex h-12 items-center justify-center rounded-full border border-white/50 bg-white/5 px-7 text-sm text-white backdrop-blur transition-colors hover:bg-white/15"
                >
                  Find your size
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-[#e6e7e2] bg-white">
        <ul className="mx-auto grid max-w-[1200px] md:grid-cols-3 md:divide-x md:divide-[#e6e7e2] md:px-6">
          {[
            {
              title: shipping.fee === 0 || shipping.freeThreshold > 0 ? 'Free shipping' : 'Delivery across Tunisia',
              text: freeShippingCondition(shipping),
            },
            ...TRUST_POINTS,
          ].map((point) => (
            <li key={point.title} className="mx-6 flex items-center gap-3 border-b border-line py-5 last:border-b-0 md:mx-0 md:justify-center md:border-b-0">
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#e6f0ec]">
                <Check className="h-4 w-4 text-pine" />
              </span>
              <span>
                <span className="block text-sm text-ink">{point.title}</span>
                <span className="mt-0.5 block text-xs text-[#737975]">{point.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Category cards */}
      {collections.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 pt-16 lg:px-8">
          <p className="text-xs uppercase tracking-[0.18em] text-moss">Shop your way</p>
          <h2 className="mt-3 text-4xl font-normal tracking-[-0.045em] text-ink lg:text-5xl lg:leading-none">What are you looking for?</h2>
          <p className="mt-4 text-base leading-7 text-muted">Start with a category and find the right fit without the guesswork.</p>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {collections.map((collection) => (
              <Link
                key={collection.slug}
                href={`/category/${collection.slug}`}
                className="group relative block h-[260px] overflow-hidden rounded-[22px] bg-stone"
              >
                {collection.image && (
                  <Image
                    src={collection.image}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <span className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3">
                  <span>
                    <span className="block text-[11px] uppercase tracking-[0.15em] text-white/70">
                      {collection.products.length} style{collection.products.length === 1 ? '' : 's'}
                    </span>
                    <span className="mt-1 block text-xl leading-7 text-white">{collection.title}</span>
                  </span>
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white text-ink transition-transform group-hover:translate-x-1">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Collections */}
      <div className="mx-auto max-w-[1320px] space-y-20 px-4 pb-28 pt-20 lg:px-8">
        {collections.length === 0 && (
          <p className="rounded-2xl border border-line bg-white px-6 py-16 text-center text-muted">
            Our collections are being updated. Please check back shortly, or{' '}
            <Link href="/shop" className="text-ink underline">
              browse all products
            </Link>
            .
          </p>
        )}

        {collections.map((collection) => (
          <section key={collection.slug} aria-labelledby={`collection-${collection.slug}`}>
            <div className="flex flex-col gap-4 rounded-[24px] bg-ink px-6 py-8 text-white md:flex-row md:items-end md:justify-between lg:p-10">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-sage">
                  {COLLECTION_EYEBROWS[collection.slug] ?? 'The collection'}
                </p>
                <h2 id={`collection-${collection.slug}`} className="mt-2 text-3xl font-normal tracking-[-0.03em] lg:text-4xl">
                  {collection.title}
                </h2>
                {collection.description && (
                  <p className="mt-2 max-w-md text-sm leading-6 text-white/75">{collection.description}</p>
                )}
              </div>
              {collection.products.length > 4 && (
                <Link
                  href={`/category/${collection.slug}`}
                  className="flex items-center gap-2 text-sm text-white underline-offset-4 hover:underline"
                >
                  View all {collection.products.length} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            {/*
              Phones: one product fills the row, two sit side by side, three or
              more scroll sideways. Desktop: always a 4-column grid.
            */}
            {(() => {
              const shown = collection.products.slice(0, 4)
              const scrolls = shown.length > 2
              return (
                <div
                  className={cn(
                    'mt-6 lg:grid lg:grid-cols-4 lg:gap-4',
                    scrolls
                      ? 'scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 lg:mx-0 lg:overflow-visible lg:px-0'
                      : shown.length === 2
                        ? 'grid grid-cols-2 gap-3'
                        : 'grid grid-cols-1',
                  )}
                >
                  {shown.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      variant="shop"
                      className={cn(scrolls && 'w-[245px] flex-shrink-0 snap-start lg:w-auto')}
                    />
                  ))}
                </div>
              )
            })()}
          </section>
        ))}
      </div>

      {/* Newsletter */}
      <section className="bg-mint">
        <div className="mx-auto max-w-[768px] px-4 py-20 text-center">
          <p className="text-xs uppercase tracking-[0.18em] text-moss">The Casalogy Edit</p>
          <h2 className="mt-3 text-4xl font-normal leading-10 tracking-[-0.04em] text-ink">Better shifts start here.</h2>
          <p className="mx-auto mt-4 max-w-[576px] text-base leading-7 text-[#5e6865]">
            Get early access to new colors, practical fit advice, and offers worth opening.
          </p>
          <div className="mx-auto mt-8 max-w-[576px]">
            <NewsletterForm variant="band" source="home" />
          </div>
        </div>
      </section>
    </div>
  )
}
