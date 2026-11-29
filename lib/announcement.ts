/**
 * The popup a visitor sees the first time they open the store. The admin
 * edits it in Admin > Announcements. Pure code only: safe for client components.
 */

export type AnnouncementItemType = 'news' | 'promo' | 'product' | 'event'

export interface AnnouncementItem {
  id: string
  type: AnnouncementItemType
  title: string
  text: string
  /** Where tapping the item goes (optional) */
  link: string
  /** For "product": which product to show */
  productId: string
  /** For "promo": the code customers can copy */
  promoCode: string
  /** For "event": free text such as "12 December, Tunis" */
  date: string
}

export interface Announcement {
  enabled: boolean
  /** Visitors see the popup once per version; changing it shows the popup to everyone again */
  version: string
  eyebrow: string
  title: string
  text: string
  items: AnnouncementItem[]
  buttonLabel: string
  buttonLink: string
}

/** A product item resolved for display */
export interface AnnouncementProduct {
  id: string
  name: string
  slug: string
  price: number
  comparePrice: number | null
  image: string | null
}

export const MAX_ANNOUNCEMENT_ITEMS = 6

export const DEFAULT_ANNOUNCEMENT: Announcement = {
  enabled: true,
  version: 'casalogy_welcome_2026_11',
  eyebrow: "What's new",
  title: "We've updated your Casalogy experience.",
  text: 'New products to discover and a lot of small things that make shopping easier.',
  items: [
    { id: 'look', type: 'news', title: 'A brand new look', text: 'A calmer, faster store that is easier to browse on your phone.', link: '', productId: '', promoCode: '', date: '' },
    { id: 'products', type: 'news', title: 'New products and colours', text: 'Fresh scrubs and lab coats, with drops and pre-orders on the way.', link: '/new-arrivals', productId: '', promoCode: '', date: '' },
    { id: 'size', type: 'news', title: 'Find your size faster', text: 'Clearer size choices on every product and an easier size guide.', link: '/size-guide', productId: '', promoCode: '', date: '' },
    { id: 'wishlist', type: 'news', title: 'Save what you love', text: 'Tap the heart on any product to keep it in your wishlist.', link: '', productId: '', promoCode: '', date: '' },
  ],
  buttonLabel: "See what's new",
  buttonLink: '/new-arrivals',
}

const TYPES: AnnouncementItemType[] = ['news', 'promo', 'product', 'event']

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

/** Only links inside the store, or full https links, are allowed. */
function safeLink(value: unknown): string {
  const link = text(value, 300)
  if (link.startsWith('/') && !link.startsWith('//')) return link
  if (/^https:\/\//i.test(link)) return link
  return ''
}

/** Accepts whatever is stored and returns a safe, complete announcement. */
export function sanitizeAnnouncement(raw: unknown): Announcement {
  if (!raw || typeof raw !== 'object') return DEFAULT_ANNOUNCEMENT
  const value = raw as Record<string, unknown>
  const items = (Array.isArray(value.items) ? value.items : [])
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .slice(0, MAX_ANNOUNCEMENT_ITEMS)
    .map((item, index) => ({
      id: text(item.id, 40) || `item-${index}`,
      type: TYPES.includes(item.type as AnnouncementItemType) ? (item.type as AnnouncementItemType) : 'news',
      title: text(item.title, 80),
      text: text(item.text, 200),
      link: safeLink(item.link),
      productId: text(item.productId, 40),
      promoCode: text(item.promoCode, 40).toUpperCase(),
      date: text(item.date, 60),
    }))
    .filter((item) => item.title || item.productId || item.promoCode)

  return {
    enabled: value.enabled !== false,
    version: text(value.version, 60) || DEFAULT_ANNOUNCEMENT.version,
    eyebrow: text(value.eyebrow, 40),
    title: text(value.title, 90) || DEFAULT_ANNOUNCEMENT.title,
    text: text(value.text, 240),
    items,
    buttonLabel: text(value.buttonLabel, 40),
    buttonLink: safeLink(value.buttonLink),
  }
}
