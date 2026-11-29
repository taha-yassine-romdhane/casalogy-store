import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { writeFile, mkdir } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

export async function GET() {
  try {
    const sections = await prisma.communitySection.findMany({
      orderBy: { sortOrder: 'asc' },
    })
    return NextResponse.json({ sections })
  } catch (error) {
    console.error('Error fetching community sections:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()

    const type = formData.get('type') as string
    const title = formData.get('title') as string
    const subtitle = formData.get('subtitle') as string | null
    const description = formData.get('description') as string | null
    const eventDate = formData.get('eventDate') as string | null
    const eventLocation = formData.get('eventLocation') as string | null
    const buttonText = formData.get('buttonText') as string | null
    const buttonLink = formData.get('buttonLink') as string | null
    const sortOrderRaw = formData.get('sortOrder') as string | null

    if (!type || !title) {
      return NextResponse.json({ error: 'Type and title are required' }, { status: 400 })
    }

    const uploadsDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')
    if (!existsSync(uploadsDir)) await mkdir(uploadsDir, { recursive: true })

    // Handle single image
    let imageUrl: string | null = null
    const imageFile = formData.get('image') as File | null
    if (imageFile && imageFile.size > 0) {
      const ts = Date.now()
      const fname = `community_${ts}_${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
      await writeFile(path.join(uploadsDir, fname), Buffer.from(await imageFile.arrayBuffer()))
      imageUrl = `/uploads/${fname}`
    }

    // Handle gallery images
    const galleryFiles = formData.getAll('gallery') as File[]
    const imageUrls: string[] = []
    for (const file of galleryFiles) {
      if (file && file.size > 0) {
        const ts = Date.now()
        const fname = `community_gallery_${ts}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
        await writeFile(path.join(uploadsDir, fname), Buffer.from(await file.arrayBuffer()))
        imageUrls.push(`/uploads/${fname}`)
      }
    }

    // Get the max sortOrder
    const lastSection = await prisma.communitySection.findFirst({ orderBy: { sortOrder: 'desc' } })
    const nextSortOrder = sortOrderRaw ? parseInt(sortOrderRaw) : (lastSection?.sortOrder ?? 0) + 1

    const section = await prisma.communitySection.create({
      data: {
        type,
        title,
        subtitle: subtitle || null,
        description: description || null,
        imageUrl,
        imageUrls: imageUrls.length > 0 ? imageUrls : null,
        eventDate: eventDate ? new Date(eventDate) : null,
        eventLocation: eventLocation || null,
        buttonText: buttonText || null,
        buttonLink: buttonLink || null,
        sortOrder: nextSortOrder,
      },
    })

    return NextResponse.json({ section })
  } catch (error) {
    console.error('Error creating community section:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
