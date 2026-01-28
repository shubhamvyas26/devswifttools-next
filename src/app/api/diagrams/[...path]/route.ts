import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const params = await context.params
  const imagePath = params.path.join('/')
  const fullPath = path.join(process.cwd(), 'data', 'diagrams', imagePath)

  if (!fs.existsSync(fullPath)) {
    return new NextResponse('Image not found', { status: 404 })
  }

  const imageBuffer = fs.readFileSync(fullPath)

  const ext = path.extname(fullPath).toLowerCase()
  const contentTypes: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
    '.ico': 'image/x-icon',
  }

  const contentType = contentTypes[ext] || 'application/octet-stream'

  return new NextResponse(imageBuffer, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
export const dynamic = 'force-dynamic'