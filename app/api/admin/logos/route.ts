import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { writeFile, mkdir } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

export async function GET() {
  try {
    const logos = await prisma.logo.findMany({
      orderBy: { sortOrder: 'asc' },
    })
    return NextResponse.json({ logos })
  } catch (error) {
    console.error('Error fetching logos:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.formData()
    const file = data.get('file') as File | null
    const name = data.get('name') as string | null

    if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
    if (!name?.trim()) return NextResponse.json({ error: 'Logo name is required' }, { status: 400 })

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Only images are allowed.' }, { status: 400 })
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Maximum size is 5MB.' }, { status: 400 })
    }

    const uploadsDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')
    if (!existsSync(uploadsDir)) await mkdir(uploadsDir, { recursive: true })

    const timestamp = Date.now()
    const originalName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const fileName = `logo_${timestamp}_${originalName}`
    const filePath = path.join(uploadsDir, fileName)
    await writeFile(filePath, Buffer.from(await file.arrayBuffer()))

    const logo = await prisma.logo.create({
      data: {
        name: name.trim(),
        url: `/uploads/${fileName}`,
      },
    })

    return NextResponse.json({ logo })
  } catch (error) {
    console.error('Error uploading logo:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
