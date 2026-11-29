import { NextRequest, NextResponse } from 'next/server'
import { verifyTokenEdge } from '@/lib/auth'
import { writeFile, access } from 'fs/promises'
import path from 'path'

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), 'public', 'uploads')

// POST /api/admin/compress
// Body: { filename: string, dataUrl: string }
// Overwrites the original file with the compressed version
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const payload = await verifyTokenEdge(token)
    if (!payload || payload.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { filename, dataUrl } = await request.json() as { filename: string; dataUrl: string }

    if (!filename || !dataUrl) {
      return NextResponse.json({ error: 'filename and dataUrl are required' }, { status: 400 })
    }

    // Prevent path traversal — only allow plain filenames with no slashes
    if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 })
    }

    const filePath = path.join(UPLOAD_DIR, filename)

    // Ensure the target file already exists (we only replace, never create new)
    try {
      await access(filePath)
    } catch {
      return NextResponse.json({ error: 'File not found on server' }, { status: 404 })
    }

    // Parse data URL  →  Buffer
    const matches = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/)
    if (!matches) {
      return NextResponse.json({ error: 'Invalid data URL format' }, { status: 400 })
    }
    const buffer = Buffer.from(matches[2], 'base64')

    // Overwrite the file
    await writeFile(filePath, buffer)

    return NextResponse.json({ success: true, size: buffer.length })
  } catch (error) {
    console.error('Compress/replace error:', error)
    return NextResponse.json({ error: 'Failed to replace image' }, { status: 500 })
  }
}
