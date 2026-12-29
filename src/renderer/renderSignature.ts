import type { Template, LayoutBlock, Styles } from '@/lib/schema'
import { escapeHtml } from '@/lib/escapeHtml'
import { sanitizeUrl, makeEmailHref, makePhoneHref } from '@/lib/sanitizeUrl'

export interface RenderResult {
  html: string
  plainText: string
  charCount: number
}

// Correct SimpleIcons slugs — twitter rebranded to x, etc.
const SOCIAL_SLUGS: Record<string, string> = {
  linkedin:  'linkedin',
  twitter:   'x',
  x:         'x',
  github:    'github',
  instagram: 'instagram',
  facebook:  'facebook',
  youtube:   'youtube',
  tiktok:    'tiktok',
  discord:   'discord',
  slack:     'slack',
  pinterest: 'pinterest',
  snapchat:  'snapchat',
  whatsapp:  'whatsapp',
  telegram:  'telegram',
  medium:    'medium',
  behance:   'behance',
  dribbble:  'dribbble',
  figma:     'figma',
}

// LinkedIn was removed from SimpleIcons CDN — inline SVG data URI avoids the 404
const LINKEDIN_PATH = 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'

function linkedInSvgUri(iconStyle: Styles['iconStyle']): string {
  const fill = iconStyle === 'mono' ? '%23333333' : iconStyle === 'outline' ? '%23888888' : '%230A66C2'
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='${fill}' d='${LINKEDIN_PATH}'/%3E%3C/svg%3E`
}

function socialIconSrc(network: string, iconStyle: Styles['iconStyle']): string {
  if (network === 'linkedin') return linkedInSvgUri(iconStyle)
  const slug = SOCIAL_SLUGS[network] ?? network
  // mono → dark gray, outline → medium gray, color → brand color (no suffix)
  const color = iconStyle === 'mono' ? '/333333' : iconStyle === 'outline' ? '/888888' : ''
  return `https://cdn.simpleicons.org/${slug}${color}`
}

export function renderSignature(
  template: Template,
  fieldValues: Record<string, string>,
  styleOverrides: Partial<Styles> = {}
): RenderResult {
  const styles: Styles = { ...template.styles, ...styleOverrides }
  let html = renderBlock(template.layout, fieldValues, styles, template)

  // Wrap in background container if set
  if (html.trim() && (styles.backgroundColor || styles.backgroundImageUrl)) {
    html = wrapBackground(html, styles)
  }

  const plainText = buildPlainText(template, fieldValues)
  return { html, plainText, charCount: html.length }
}

function wrapBackground(html: string, styles: Styles): string {
  const parts: string[] = ['border-collapse:collapse', 'width:100%']
  if (styles.backgroundColor) parts.push(`background-color:${escapeHtml(styles.backgroundColor)}`)
  const bgUrl = styles.backgroundImageUrl ? sanitizeUrl(styles.backgroundImageUrl) : ''
  if (bgUrl) parts.push(`background-image:url(${bgUrl});background-size:cover;background-position:center`)
  return (
    `<table cellpadding="16" cellspacing="0" border="0" width="100%" style="${parts.join(';')};">` +
    `<tbody><tr><td>${html}</td></tr></tbody></table>`
  )
}

function interpolate(str: string, fieldValues: Record<string, string>, styles: Styles): string {
  return str
    .replace(/\{styles\.(\w+)\}/g, (_, key) => escapeHtml(String((styles as Record<string, unknown>)[key] ?? '')))
    .replace(/\{(\w+)\}/g, (_, key) => escapeHtml(fieldValues[key] ?? ''))
}

function renderBlock(
  block: LayoutBlock,
  fieldValues: Record<string, string>,
  styles: Styles,
  template: Template
): string {
  switch (block.type) {
    case 'table':      return renderTable(block, fieldValues, styles, template)
    case 'row':        return renderRow(block, fieldValues, styles, template)
    case 'column':     return renderColumn(block, fieldValues, styles, template)
    case 'text':       return renderText(block, fieldValues, styles)
    case 'image':      return renderImage(block, fieldValues, styles)
    case 'divider':    return renderDivider(block, styles)
    case 'social':     return renderSocial(block, fieldValues, styles, template)
    case 'button':     return renderButton(block, fieldValues, styles)
    case 'banner':     return renderBanner(block, fieldValues, styles)
    case 'disclaimer': return renderDisclaimer(block, fieldValues, styles)
    default:           return ''
  }
}

function renderChildren(block: LayoutBlock, fv: Record<string, string>, styles: Styles, template: Template): string {
  if (!block.children?.length) return ''
  return block.children.map(c => renderBlock(c, fv, styles, template)).join('')
}

function renderTable(block: LayoutBlock, fv: Record<string, string>, styles: Styles, template: Template): string {
  const attrs = block.attrs ?? {}
  const width = attrs.width ?? '100%'
  const inner = renderChildren(block, fv, styles, template)
  if (!inner.trim()) return ''
  return `<table width="${width}" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;${attrs.style ?? ''}"><tbody>${inner}</tbody></table>`
}

function renderRow(block: LayoutBlock, fv: Record<string, string>, styles: Styles, template: Template): string {
  const inner = renderChildren(block, fv, styles, template)
  if (!inner.trim()) return ''
  const style = (block.attrs?.style as string) ?? ''
  return `<tr${style ? ` style="${interpolate(style, fv, styles)}"` : ''}>${inner}</tr>`
}

function renderColumn(block: LayoutBlock, fv: Record<string, string>, styles: Styles, template: Template): string {
  const inner = renderChildren(block, fv, styles, template)
  if (!inner.trim()) return ''
  const attrs = block.attrs ?? {}
  const style = interpolate((attrs.style as string) ?? '', fv, styles)
  const valign = (attrs.valign as string) ?? 'top'
  const width = attrs.width ? ` width="${attrs.width}"` : ''
  return `<td${width} valign="${valign}"${style ? ` style="${style}"` : ''}>${inner}</td>`
}

function renderText(block: LayoutBlock, fv: Record<string, string>, styles: Styles): string {
  const attrs = block.attrs ?? {}
  const fieldKey = attrs.fieldKey as string | undefined
  const value = fieldKey ? (fv[fieldKey] ?? '').trim() : ''
  if (fieldKey && !value) return ''

  const style = interpolate(
    (attrs.style as string) ?? `font-family:${styles.fontFamily};font-size:${styles.fontSize}px;color:#333333;`,
    fv, styles
  )
  const tag = (attrs.tag as string) ?? 'span'
  const prefix = attrs.prefix ? escapeHtml(attrs.prefix as string) : ''
  const separator = attrs.separator as string | undefined
  const nextFieldKey = attrs.nextFieldKey as string | undefined

  let content = escapeHtml(value)

  const hrefTemplate = attrs.href as string | undefined
  let href = ''
  if (hrefTemplate && value) {
    if (hrefTemplate.startsWith('mailto:')) href = makeEmailHref(value)
    else if (hrefTemplate.startsWith('tel:'))    href = makePhoneHref(value)
    else                                           href = sanitizeUrl(value)
  }
  if (href) content = `<a href="${href}" style="color:inherit;text-decoration:none;">${content}</a>`

  if (separator && nextFieldKey) {
    const nextValue = (fv[nextFieldKey] ?? '').trim()
    if (nextValue) content += escapeHtml(separator) + escapeHtml(nextValue)
  }

  if (!content.trim()) return ''
  return `${prefix}<${tag} style="${style}">${content}</${tag}>`
}

function renderImage(block: LayoutBlock, fv: Record<string, string>, styles: Styles): string {
  const attrs = block.attrs ?? {}
  const fieldKey = attrs.fieldKey as string | undefined
  const src = fieldKey ? sanitizeUrl(fv[fieldKey] ?? '') : sanitizeUrl((attrs.src as string) ?? '')
  if (!src) return ''

  const width = (attrs.width as number) ?? 60
  const height = (attrs.height as number) ?? 60
  const alt = escapeHtml((attrs.alt as string) ?? '')
  const extraStyle = interpolate((attrs.style as string) ?? '', fv, styles)
  const marginRight = (attrs.marginRight as number) ?? 0
  const totalStyle = ['display:block', marginRight ? `margin-right:${marginRight}px` : '', extraStyle].filter(Boolean).join(';')
  return `<img src="${src}" width="${width}" height="${height}" alt="${alt}" style="${totalStyle}" />`
}

function renderDivider(block: LayoutBlock, styles: Styles): string {
  const style = `border:0;border-top:1px ${styles.dividerStyle} ${styles.dividerColor};margin:${styles.spacing / 2}px 0;`
  return `<hr style="${style}${(block.attrs?.style as string) ?? ''}" />`
}

function renderSocial(block: LayoutBlock, fv: Record<string, string>, styles: Styles, template: Template): string {
  const socialFields = template.fields.filter(f => f.type === 'social')
  const icons: string[] = []

  for (const field of socialFields) {
    const url = sanitizeUrl(fv[field.key] ?? '')
    if (!url) continue
    const network = field.key.replace('social_', '').toLowerCase()
    const src = socialIconSrc(network, styles.iconStyle)
    const size = (block.attrs?.iconSize as number) ?? 20
    const gap = (block.attrs?.iconSpacing as number) ?? 6
    icons.push(
      `<a href="${url}" style="display:inline-block;margin-right:${gap}px;text-decoration:none;" target="_blank">` +
      `<img src="${src}" width="${size}" height="${size}" alt="${escapeHtml(field.label)}" style="display:block;" /></a>`
    )
  }

  if (!icons.length) return ''
  const pt = (block.attrs?.paddingTop as number) ?? styles.spacing
  return `<table cellpadding="0" cellspacing="0" border="0" style="margin-top:${pt}px;"><tbody><tr><td>${icons.join('')}</td></tr></tbody></table>`
}

function renderButton(block: LayoutBlock, fv: Record<string, string>, styles: Styles): string {
  const attrs = block.attrs ?? {}
  const fieldKey = attrs.fieldKey as string | undefined
  const url = fieldKey ? sanitizeUrl(fv[fieldKey] ?? '') : sanitizeUrl((attrs.href as string) ?? '')
  if (!url) return ''

  const label = escapeHtml((attrs.label as string) ?? 'Click here')
  const bg = (attrs.bg as string) ?? styles.primaryColor
  const color = (attrs.color as string) ?? '#ffffff'
  const fontSize = (attrs.fontSize as number) ?? styles.fontSize
  const pv = (attrs.paddingV as number) ?? 8
  const ph = (attrs.paddingH as number) ?? 16
  const mt = (attrs.marginTop as number) ?? styles.spacing

  return (
    `<table cellpadding="0" cellspacing="0" border="0" style="margin-top:${mt}px;">` +
    `<tbody><tr><td style="background-color:${bg};border-radius:4px;padding:${pv}px ${ph}px;">` +
    `<a href="${url}" style="color:${color};font-family:${styles.fontFamily};font-size:${fontSize}px;` +
    `font-weight:bold;text-decoration:none;display:inline-block;">${label}</a>` +
    `</td></tr></tbody></table>`
  )
}

function renderBanner(block: LayoutBlock, fv: Record<string, string>, styles: Styles): string {
  const attrs = block.attrs ?? {}
  const fieldKey = attrs.fieldKey as string | undefined
  const src = fieldKey ? sanitizeUrl(fv[fieldKey] ?? '') : sanitizeUrl((attrs.src as string) ?? '')
  if (!src) return ''

  const width = (attrs.width as number) ?? 600
  const height = (attrs.height as number) ?? 80
  const href = attrs.linkFieldKey ? sanitizeUrl(fv[attrs.linkFieldKey as string] ?? '') : ''
  const mt = (attrs.marginTop as number) ?? styles.spacing
  const img = `<img src="${src}" width="${width}" height="${height}" alt="Banner" style="display:block;max-width:100%;" />`

  return (
    `<table width="${width}" cellpadding="0" cellspacing="0" border="0" style="margin-top:${mt}px;">` +
    `<tbody><tr><td style="line-height:0;font-size:0;">` +
    (href ? `<a href="${href}" style="text-decoration:none;">${img}</a>` : img) +
    `</td></tr></tbody></table>`
  )
}

function renderDisclaimer(block: LayoutBlock, fv: Record<string, string>, styles: Styles): string {
  const attrs = block.attrs ?? {}
  const fieldKey = attrs.fieldKey as string | undefined
  const text = (fieldKey ? fv[fieldKey] ?? '' : (attrs.text as string) ?? '').trim()
  if (!text) return ''

  const fontSize = (attrs.fontSize as number) ?? 10
  const color = (attrs.color as string) ?? '#888888'
  const mt = (attrs.marginTop as number) ?? styles.spacing * 2

  return `<p style="font-family:${styles.fontFamily};font-size:${fontSize}px;color:${color};line-height:1.4;margin:${mt}px 0 0 0;padding:0;">${escapeHtml(text)}</p>`
}

function buildPlainText(template: Template, fv: Record<string, string>): string {
  const lines: string[] = []
  for (const field of template.fields) {
    if (['image', 'color', 'toggle'].includes(field.type)) continue
    const val = (fv[field.key] ?? '').trim()
    if (val) lines.push(val)
  }
  return lines.join('\n')
}
