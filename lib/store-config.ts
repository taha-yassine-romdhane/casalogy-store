import { prisma } from '@/lib/prisma'
import { DEFAULT_SHIPPING, sanitizeShipping, ShippingSettings } from '@/lib/shipping'
import { Announcement, AnnouncementProduct, DEFAULT_ANNOUNCEMENT, sanitizeAnnouncement } from '@/lib/announcement'

/** Server-side readers for what the admin configures (stored in the settings table). */

async function readSetting(key: string): Promise<unknown> {
  const row = await prisma.setting.findUnique({ where: { key } })
  if (!row) return null
  try {
    return JSON.parse(row.value)
  } catch {
    return null
  }
}

export async function getShippingSettings(): Promise<ShippingSettings> {
  try {
    const raw = await readSetting('shipping')
    return raw ? sanitizeShipping(raw) : DEFAULT_SHIPPING
  } catch (error) {
    console.error('Could not read shipping settings, using defaults:', error)
    return DEFAULT_SHIPPING
  }
}

export async function getAnnouncement(): Promise<Announcement> {
  try {
    const raw = await readSetting('announcement')
    return raw ? sanitizeAnnouncement(raw) : DEFAULT_ANNOUNCEMENT
  } catch (error) {
    console.error('Could not read the announcement, using the default:', error)
    return DEFAULT_ANNOUNCEMENT
  }
}

/** Name, price and photo of the products an announcement points at (active products only). */
export async function getAnnouncementProducts(announcement: Announcement): Promise<Record<string, AnnouncementProduct>> {
  const ids = [...new Set(announcement.items.filter((item) => item.type === 'product' && item.productId).map((item) => item.productId))]
  if (ids.length === 0) return {}
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      comparePrice: true,
      images: { orderBy: [{ isMain: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { url: true } },
    },
  })
  return Object.fromEntries(
    products.map((product) => [
      product.id,
      {
        id: product.id,
        name: product.name.trim(),
        slug: product.slug,
        price: Number(product.price),
        comparePrice: product.comparePrice ? Number(product.comparePrice) : null,
        image: product.images[0]?.url ?? null,
      },
    ]),
  )
}
