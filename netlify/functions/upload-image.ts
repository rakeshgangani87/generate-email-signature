import type { Handler } from '@netlify/functions'
import { getStore } from '@netlify/blobs'

const MAX_SIZE = 2 * 1024 * 1024
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

const ipTimestamps: Map<string, number[]> = new Map()
const RATE_LIMIT = 10
const RATE_WINDOW = 60 * 1000

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const timestamps = (ipTimestamps.get(ip) ?? []).filter(t => now - t < RATE_WINDOW)
  if (timestamps.length >= RATE_LIMIT) return true
  timestamps.push(now)
  ipTimestamps.set(ip, timestamps)
  return false
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: { 'Access-Control-Allow-Origin': '*' }, body: '' }
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  const ip = event.headers['x-forwarded-for'] ?? 'unknown'
  if (isRateLimited(ip)) {
    return { statusCode: 429, body: JSON.stringify({ error: 'Rate limit exceeded. Try again in a minute.' }) }
  }

  try {
    const body = event.isBase64Encoded
      ? Buffer.from(event.body ?? '', 'base64')
      : Buffer.from(event.body ?? '')

    if (body.length > MAX_SIZE) {
      return { statusCode: 413, body: JSON.stringify({ error: 'File too large. Max 2 MB.' }) }
    }

    const mime = detectMime(body)
    if (!mime || !ALLOWED_TYPES.includes(mime)) {
      return { statusCode: 415, body: JSON.stringify({ error: 'Unsupported file type. Use PNG, JPG, GIF, or WebP.' }) }
    }

    const ext = mime.split('/')[1].replace('jpeg', 'jpg')
    const key = `uploads/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`

    const store = getStore('signature-images')
    await store.set(key, body, { metadata: { contentType: mime } })

    const url = `${process.env.URL ?? 'https://your-site.netlify.app'}/.netlify/blobs/${key}`

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    }
  } catch (err) {
    console.error('Upload error:', err)
    return { statusCode: 500, body: JSON.stringify({ error: 'Upload failed.' }) }
  }
}

function detectMime(buf: Buffer): string | null {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png'
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg'
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif'
  if (buf[8] === 0x57 && buf[9] === 0x45) return 'image/webp'
  return null
}
