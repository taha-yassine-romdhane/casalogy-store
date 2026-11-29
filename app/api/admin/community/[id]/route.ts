import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { writeFile, mkdir } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('application/json')) {
      // Simple field update (toggle active, reorder)
      const body = await request.json()
      const data: { isActive?: boolean; sortOrder?: number } = {}
      if (typeof body.isActive === 'boolean') data.isActive = body.isActive
      if (Number.isInteger(body.sortOrder)) data.sortOrder = body.sortOrder
      if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
      }
      const section = await prisma.communitySection.update({
        where: { id },
        data,
      })
      return NextResponse.json({ section })
    }

    // FormData update (with possible new images)
    const formData = await request.formData()
    const uploadsDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')
    if (!existsSync(uploadsDir)) await mkdir(uploadsDir, { recursive: true })

    const updateData: Record<string, unknown> = {}

    for (const key of ['type', 'title', 'subtitle', 'description', 'eventLocation', 'buttonText', 'buttonLink']) {
      const val = formData.get(key)
      if (val !== null) updateData[key] = val || null
    }
    const eventDate = formData.get('eventDate') as string | null
    if (eventDate !== null) updateData.eventDate = eventDate ? new Date(eventDate) : null
    const isActive = formData.get('isActive')
    if (isActive !== null) updateData.isActive = isActive === 'true'

    // Replace main image if new one uploaded
    const imageFile = formData.get('image') as File | null
    if (imageFile && imageFile.size > 0) {
      const ts = Date.now()
      const fname = `community_${ts}_${imageFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
      await writeFile(path.join(uploadsDir, fname), Buffer.from(await imageFile.arrayBuffer()))
      updateData.imageUrl = `/uploads/${fname}`
    }

    // Replace gallery images if new ones uploaded
    const galleryFiles = formData.getAll('gallery') as File[]
    const validGallery = galleryFiles.filter(f => f && f.size > 0)
    if (validGallery.length > 0) {
      const imageUrls: string[] = []
      for (const file of validGallery) {
        const ts = Date.now()
        const fname = `community_gallery_${ts}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
        await writeFile(path.join(uploadsDir, fname), Buffer.from(await file.arrayBuffer()))
        imageUrls.push(`/uploads/${fname}`)
      }
      updateData.imageUrls = imageUrls
    }

    const section = await prisma.communitySection.update({ where: { id }, data: updateData })
    return NextResponse.json({ section })
  } catch (error) {
    console.error('Error updating community section:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.communitySection.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting community section:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
