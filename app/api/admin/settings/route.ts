import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyTokenEdge } from '@/lib/auth'

async function getSetting(key: string): Promise<any> {
  const row = await (prisma as any).setting.findUnique({ where: { key } })
  if (!row) return null
  try { return JSON.parse(row.value) } catch { return row.value }
}

async function setSetting(key: string, value: any) {
  const serialized = JSON.stringify(value)
  await (prisma as any).setting.upsert({
    where: { key },
    update: { value: serialized, updatedAt: new Date() },
    create: { key, value: serialized },
  })
}

async function adminGuard(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value
  if (!token) return null
  const payload = await verifyTokenEdge(token)
  if (!payload || payload.role !== 'ADMIN') return null
  return payload
}

// GET /api/admin/settings?keys=store,shipping,...
export async function GET(request: NextRequest) {
  const payload = await adminGuard(request)
  if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const keys = (request.nextUrl.searchParams.get('keys') || 'store,shipping,notifications').split(',')
  const result: Record<string, any> = {}
  await Promise.all(keys.map(async (k) => { result[k] = await getSetting(k) }))
  return NextResponse.json(result)
}

// PUT /api/admin/settings
// Body: { key: string, value: any }
export async function PUT(request: NextRequest) {
  const payload = await adminGuard(request)
  if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  if (!body.key) return NextResponse.json({ error: 'key is required' }, { status: 400 })

  await setSetting(body.key, body.value)
  return NextResponse.json({ success: true })
}
