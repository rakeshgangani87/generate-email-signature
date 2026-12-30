declare global {
  interface Window {
    dataLayer: unknown[]
    gtag: (...args: unknown[]) => void
  }
}

function gtag(...args: unknown[]) {
  if (typeof window === 'undefined') return
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push(args)
}

function track(eventName: string, params?: Record<string, string | number | boolean>) {
  gtag('event', eventName, params)
}

// ─── Template events ─────────────────────────────────────────────────────────

export function trackTemplateSelect(template: {
  id: string; name: string; level: string; category: string
}) {
  track('template_select', {
    template_id:       template.id,
    template_name:     template.name,
    template_level:    template.level,
    template_category: template.category,
  })
}

export function trackTemplateFavorite(templateId: string, action: 'add' | 'remove') {
  track('template_favorite', { template_id: templateId, action })
}

// ─── Export / copy events ─────────────────────────────────────────────────────

export function trackCopySignature(templateId: string, templateName: string) {
  track('copy_signature', { template_id: templateId, template_name: templateName })
}

export function trackCopyHtml(templateId: string, templateName: string) {
  track('copy_html', { template_id: templateId, template_name: templateName })
}

export function trackDownload(templateId: string, templateName: string) {
  track('download_signature', { template_id: templateId, template_name: templateName })
}

// ─── Preview events ───────────────────────────────────────────────────────────

export function trackViewSource(templateId: string) {
  track('view_source', { template_id: templateId })
}

export function trackViewPreview(templateId: string) {
  track('view_preview', { template_id: templateId })
}

// ─── Browse / filter events ───────────────────────────────────────────────────

export function trackLevelFilter(level: string) {
  track('level_filter', { level })
}

export function trackSearch(query: string) {
  track('search', { search_term: query })
}

// ─── Navigation / outbound events ────────────────────────────────────────────

export function trackHowToInstall() {
  track('how_to_install_click')
}

export function trackViewOnGithub() {
  track('view_on_github')
}

// ─── Style events ─────────────────────────────────────────────────────────────

export function trackStyleChange(styleKey: string, value: string | number) {
  track('style_change', { style_key: styleKey, value: String(value) })
}

export function trackStyleReset() {
  track('style_reset')
}

export function trackFieldToggle(fieldKey: string, hidden: boolean) {
  track('field_toggle', { field_key: fieldKey, hidden })
}
