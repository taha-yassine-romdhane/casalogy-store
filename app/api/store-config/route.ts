import { NextResponse } from 'next/server'
import { getAnnouncement, getAnnouncementProducts, getShippingSettings } from '@/lib/store-config'

// Read on every visit so admin changes show immediately
export const dynamic = 'force-dynamic'

// GET /api/store-config - delivery pricing and the current announcement, for the storefront
export async function GET() {
  const [shipping, announcement] = await Promise.all([getShippingSettings(), getAnnouncement()])
  const products = await getAnnouncementProducts(announcement).catch(() => ({}))
  return NextResponse.json({ shipping, announcement, products })
}
