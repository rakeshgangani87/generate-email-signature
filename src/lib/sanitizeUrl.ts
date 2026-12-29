const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:']

export function sanitizeUrl(url: string): string {
  if (!url || url.trim() === '') return ''
  // Allow root-relative paths (e.g. /backgrounds/bg-dots.svg) — no protocol risk
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try {
    const parsed = new URL(url.includes(':') ? url : `https://${url}`)
    if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) return ''
    return parsed.href
  } catch {
    return ''
  }
}

export function makeEmailHref(email: string): string {
  if (!email) return ''
  return `mailto:${email}`
}

export function makePhoneHref(phone: string): string {
  if (!phone) return ''
  return `tel:${phone.replace(/\s/g, '')}`
}
