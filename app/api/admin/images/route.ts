import { NextRequest, NextResponse } from 'next/server'
import { verifyTokenEdge } from '@/lib/auth'
import { readdir, stat, unlink } from 'fs/promises'
import path from 'path'
import { prisma } from '@/lib/prisma'

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')

export async function GET(request: NextRequest) {
  try {
    // Verify admin authentication
    const token = request.cookies.get('auth-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await verifyTokenEdge(token)
    if (!payload || payload.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Build usage map: url -> array of labels
    const usageMap = new Map<string, string[]>()

    const addUsage = (url: string | null | undefined, label: string) => {
      if (!url) return
      const existing = usageMap.get(url) ?? []
      existing.push(label)
      usageMap.set(url, existing)
    }

    // Query all models in parallel
    const [
      productImages,
      heroSections,
      featuredCategories,
      logos,
      communitySections,
      testimonials,
      categories,
    ] = await Promise.all([
      prisma.productImage.findMany({ include: { product: { select: { name: true } } } }),
      prisma.heroSection.findMany({ select: { mediaUrl: true, mediaUrls: true, title: true } }),
      prisma.featuredCategory.findMany({ include: { category: { select: { name: true } } } }),
      prisma.logo.findMany({ select: { url: true, name: true } }),
      prisma.communitySection.findMany({ select: { imageUrl: true, imageUrls: true, title: true } }),
      prisma.testimonial.findMany({ select: { screenshotUrl: true, name: true } }),
      prisma.category.findMany({ select: { image: true, name: true } }),
    ])

    // ProductImage
    for (const pi of productImages) {
      addUsage(pi.url, `Product: ${pi.product.name}`)
    }

    // HeroSection - mediaUrl (single) + mediaUrls (JSON array)
    for (const hs of heroSections) {
      addUsage(hs.mediaUrl, `Hero: ${hs.title}`)
      if (Array.isArray(hs.mediaUrls)) {
        for (const url of hs.mediaUrls as string[]) {
          addUsage(url, `Hero: ${hs.title}`)
        }
      }
    }

    // FeaturedCategory
    for (const fc of featuredCategories) {
      addUsage(fc.imageUrl, `Featured Category: ${fc.category.name}`)
    }

    // Logo
    for (const logo of logos) {
      addUsage(logo.url, `Logo: ${logo.name}`)
    }

    // CommunitySection - imageUrl (single) + imageUrls (JSON array)
    for (const cs of communitySections) {
      addUsage(cs.imageUrl, `Community: ${cs.title}`)
      if (Array.isArray(cs.imageUrls)) {
        for (const url of cs.imageUrls as string[]) {
          addUsage(url, `Community: ${cs.title}`)
        }
      }
    }

    // Testimonial
    for (const t of testimonials) {
      addUsage(t.screenshotUrl, `Testimonial: ${t.name}`)
    }

    // Category
    for (const cat of categories) {
      addUsage(cat.image, `Category: ${cat.name}`)
    }

    // Read the uploads directory
    const files = await readdir(UPLOAD_DIR)

    // Filter to image files only
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg']
    const imageFiles = files.filter(file => {
      const ext = path.extname(file).toLowerCase()
      return imageExtensions.includes(ext) && !file.startsWith('.')
    })

    const mimeTypes: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    }

    // Get file details with usage info
    const images = await Promise.all(
      imageFiles.map(async (filename) => {
        const filePath = path.join(UPLOAD_DIR, filename)
        const stats = await stat(filePath)
        const ext = path.extname(filename).toLowerCase()

        const imageUrl = `/uploads/${filename}`
        const usedIn = usageMap.get(imageUrl) ?? []

        return {
          id: filename,
          filename,
          originalName: filename.replace(/^\d+_/, ''),
          url: imageUrl,
          size: stats.size,
          type: mimeTypes[ext] || 'image/jpeg',
          uploadedAt: stats.mtime.toISOString(),
          isUsed: usedIn.length > 0,
          usedIn,
        }
      })
    )

    // Sort by upload date (newest first)
    images.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())

    return NextResponse.json(images)
  } catch (error) {
    console.error('Error listing images:', error)
    return NextResponse.json({ error: 'Failed to list images' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Verify admin authentication
    const token = request.cookies.get('auth-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await verifyTokenEdge(token)
    if (!payload || payload.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const filename = searchParams.get('filename')

    if (!filename) {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 })
    }

    // Prevent directory traversal attacks
    const sanitizedFilename = path.basename(filename)
    const filePath = path.join(UPLOAD_DIR, sanitizedFilename)

    // Check if file exists and is within uploads directory
    if (!filePath.startsWith(UPLOAD_DIR)) {
      return NextResponse.json({ error: 'Invalid file path' }, { status: 400 })
    }

    await unlink(filePath)

    return NextResponse.json({ success: true, message: 'Image deleted successfully' })
  } catch (error) {
    console.error('Error deleting image:', error)
    return NextResponse.json({ error: 'Failed to delete image' }, { status: 500 })
  }
}
