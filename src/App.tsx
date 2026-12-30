import { useState, useMemo, useCallback, useRef } from 'react'
import { useTemplates } from './hooks/useTemplates'
import { useStore } from './store/useStore'
import { renderSignature } from './renderer/renderSignature'
import { TemplateCard } from './components/TemplateCard'
import { HighlightedHtml } from './lib/highlightHtml'
import {
  trackTemplateSelect, trackTemplateFavorite,
  trackCopySignature, trackCopyHtml, trackDownload,
  trackViewSource, trackViewPreview,
  trackLevelFilter, trackSearch,
  trackHowToInstall, trackViewOnGithub,
  trackStyleChange, trackStyleReset, trackFieldToggle,
} from './lib/analytics'
import type { Styles } from './lib/schema'

// ─── Constants ─────────────────────────────────────────────────────────────

type Level = 'all' | 'simple' | 'standard' | 'professional' | 'advanced'

const LEVEL_FILTERS: { value: Level; label: string; inactive: string; active: string }[] = [
  { value: 'all',          label: 'All',          inactive: 'bg-gray-100 text-gray-600 hover:bg-gray-200',         active: 'bg-gray-900 text-white' },
  { value: 'simple',       label: 'Simple',       inactive: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100', active: 'bg-emerald-600 text-white' },
  { value: 'standard',     label: 'Standard',     inactive: 'bg-blue-50 text-blue-700 hover:bg-blue-100',          active: 'bg-blue-600 text-white' },
  { value: 'professional', label: 'Pro',          inactive: 'bg-violet-50 text-violet-700 hover:bg-violet-100',    active: 'bg-violet-600 text-white' },
  { value: 'advanced',     label: 'Advanced',     inactive: 'bg-amber-50 text-amber-700 hover:bg-amber-100',       active: 'bg-amber-600 text-white' },
]

const FONTS = [
  { label: 'Arial',           value: 'Arial, Helvetica, sans-serif' },
  { label: 'Calibri',         value: 'Calibri, Arial, sans-serif' },
  { label: 'Century Gothic',  value: "'Century Gothic', sans-serif" },
  { label: 'Courier New',     value: "'Courier New', Courier, monospace" },
  { label: 'Garamond',        value: 'Garamond, serif' },
  { label: 'Georgia',         value: "Georgia, 'Times New Roman', serif" },
  { label: 'Helvetica',       value: 'Helvetica, Arial, sans-serif' },
  { label: 'Palatino',        value: "Palatino, 'Palatino Linotype', serif" },
  { label: 'Tahoma',          value: 'Tahoma, Geneva, sans-serif' },
  { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
  { label: 'Trebuchet MS',    value: "'Trebuchet MS', Arial, sans-serif" },
  { label: 'Verdana',         value: 'Verdana, Geneva, sans-serif' },
]

const FIELD_ICONS: Record<string, string> = {
  text: 'T', email: '@', phone: '↗', url: '⬡',
  image: '⬚', textarea: '¶', social: '#', select: '▾',
}

const BG_PRESETS = [
  { label: 'Diagonal Lines',   url: '/backgrounds/bg-diagonal-lines.svg' },
  { label: 'Dots',             url: '/backgrounds/bg-dots.svg' },
  { label: 'Grid',             url: '/backgrounds/bg-grid.svg' },
  { label: 'Blue Gradient',    url: '/backgrounds/bg-gradient-blue.svg' },
  { label: 'Indigo Gradient',  url: '/backgrounds/bg-gradient-indigo.svg' },
  { label: 'Green Gradient',   url: '/backgrounds/bg-gradient-green.svg' },
  { label: 'Slate Gradient',   url: '/backgrounds/bg-gradient-slate.svg' },
  { label: 'Waves',            url: '/backgrounds/bg-waves.svg' },
  { label: 'Dark Mesh',        url: '/backgrounds/bg-dark-mesh.svg' },
  { label: 'Corner Accent',    url: '/backgrounds/bg-corner-accent.svg' },
  { label: 'Hexagons',         url: '/backgrounds/bg-hexagons.svg' },
  { label: 'Topography',       url: '/backgrounds/bg-topography.svg' },
]

// ─── Helpers ────────────────────────────────────────────────────────────────

async function copyRichText(html: string) {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }) })
    ])
    return true
  } catch { return false }
}

function downloadHtml(html: string, name: string) {
  const blob = new Blob([`<!DOCTYPE html><html><body>${html}</body></html>`], { type: 'text/html' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${name.toLowerCase().replace(/\s+/g, '-')}-signature.html`
  a.click()
  URL.revokeObjectURL(a.href)
}

// ─── App ────────────────────────────────────────────────────────────────────

export default function App() {
  const { templates, loading } = useTemplates()
  const {
    selectedTemplateId, fieldValues, styleOverrides, hiddenFields,
    setSelectedTemplate, setFieldValue,
    setStyleOverride, clearStyleOverride, resetStyleOverrides,
    toggleFavorite, favorites, toggleHiddenField
  } = useStore()

  const [levelFilter, setLevelFilter] = useState<Level>('all')
  const [search, setSearch]           = useState('')
  const [copied, setCopied]           = useState<'sig' | 'html' | null>(null)
  const [leftTab, setLeftTab]         = useState<'fields' | 'style'>('fields')
  const [mobileTab, setMobileTab]     = useState<'templates' | 'edit' | 'preview'>('templates')
  const [previewHeight, setPreviewHeight] = useState(320)
  const [showSource, setShowSource]   = useState(false)
  const dragStartY   = useRef<number>(0)
  const dragStartH   = useRef<number>(0)
  const isDragging   = useRef(false)

  const onDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    isDragging.current = true
    dragStartY.current = e.clientY
    dragStartH.current = previewHeight
    document.body.style.cursor = 'ns-resize'
    document.body.style.userSelect = 'none'

    const onMove = (ev: MouseEvent) => {
      if (!isDragging.current) return
      const delta = dragStartY.current - ev.clientY
      setPreviewHeight(Math.min(700, Math.max(160, dragStartH.current + delta)))
    }
    const onUp = () => {
      isDragging.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }, [previewHeight])

  const selectedTemplate = useMemo(
    () => templates.find(t => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId]
  )

  const effectiveFieldValues = useMemo(() => {
    if (!hiddenFields.length) return fieldValues
    const out: Record<string, string> = { ...fieldValues }
    for (const key of hiddenFields) out[key] = ''
    return out
  }, [fieldValues, hiddenFields])

  const renderResult = useMemo(
    () => selectedTemplate ? renderSignature(selectedTemplate, effectiveFieldValues, styleOverrides) : null,
    [selectedTemplate, effectiveFieldValues, styleOverrides]
  )

  const filtered = useMemo(() => {
    let list = templates
    if (levelFilter !== 'all') list = list.filter(t => t.level === levelFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(t =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.tags.some(tag => tag.toLowerCase().includes(q)) ||
        t.audience.some(a => a.toLowerCase().includes(q))
      )
    }
    return list
  }, [templates, levelFilter, search])

  const handleSelect = useCallback((id: string) => {
    setSelectedTemplate(id)
    setMobileTab('edit')
    const t = templates.find(t => t.id === id)
    if (t) trackTemplateSelect({ id: t.id, name: t.name, level: t.level, category: t.category })
  }, [setSelectedTemplate, templates])

  const handleCopySig = async () => {
    if (!renderResult) return
    const ok = await copyRichText(renderResult.html)
    if (ok) {
      setCopied('sig')
      setTimeout(() => setCopied(null), 2200)
      if (selectedTemplate) trackCopySignature(selectedTemplate.id, selectedTemplate.name)
    }
  }

  const handleCopyHtml = async () => {
    if (!renderResult) return
    await navigator.clipboard.writeText(renderResult.html)
    setCopied('html')
    setTimeout(() => setCopied(null), 2200)
    if (selectedTemplate) trackCopyHtml(selectedTemplate.id, selectedTemplate.name)
  }

  const resolvedStyle = (key: keyof Styles): string | number => {
    if (key in styleOverrides) return styleOverrides[key] as string | number
    return selectedTemplate ? (selectedTemplate.styles as Record<string, unknown>)[key] as string | number : ''
  }

  const charCount = renderResult?.charCount ?? 0
  const charState = charCount > 10000 ? 'over' : charCount > 8000 ? 'warn' : 'ok'

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-100 overflow-hidden" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>

      {/* ══════════════════════════════════════════════
          MOBILE TOP NAV
      ══════════════════════════════════════════════ */}
      <nav className="md:hidden flex-shrink-0 bg-white border-b border-gray-200 flex">
        {([
          {
            tab: 'templates' as const,
            label: 'Templates',
            icon: (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
                <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
              </svg>
            ),
            disabled: false,
          },
          {
            tab: 'edit' as const,
            label: 'Edit',
            icon: (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            ),
            disabled: !selectedTemplate,
          },
          {
            tab: 'preview' as const,
            label: 'Preview',
            icon: (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            ),
            disabled: !selectedTemplate,
          },
        ] as const).map(({ tab, label, icon, disabled }) => (
          <button
            key={tab}
            onClick={() => { if (!disabled) setMobileTab(tab) }}
            className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
              mobileTab === tab
                ? 'text-indigo-600'
                : disabled
                ? 'text-gray-300 cursor-default'
                : 'text-gray-400 active:text-gray-600'
            }`}
          >
            {icon}
            {label}
            {tab === 'preview' && renderResult && mobileTab !== 'preview' && (
              <span className="absolute top-2 right-[calc(50%-14px)] w-1.5 h-1.5 rounded-full bg-indigo-500" />
            )}
          </button>
        ))}
      </nav>

      {/* ══════════════════════════════════════════════
          LEFT PANEL  —  30%
      ══════════════════════════════════════════════ */}
      <div className={`flex flex-col bg-white border-r border-gray-200
        flex-1 min-h-0 w-full md:flex-none md:flex-shrink-0 md:w-[30%] md:min-w-[300px] md:max-w-[400px]
        ${mobileTab !== 'edit' ? 'hidden md:flex' : 'flex'}`}>

        {/* ── Gradient header ─────────────────────── */}
        <div className="flex-shrink-0 px-5 py-4 bg-gradient-to-br from-indigo-600 to-violet-600">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 bg-white/15 rounded-xl flex items-center justify-center backdrop-blur-sm">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <rect x="1.5" y="3.5" width="15" height="11" rx="2" stroke="white" strokeWidth="1.5"/>
                <path d="M1.5 6.5l7.5 5 7.5-5" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <div>
              <p className="text-white font-bold text-sm leading-tight">Email Signature</p>
              <p className="text-indigo-200 text-[11px] leading-tight">Generator</p>
            </div>

          </div>

          {/* Fields / Style tabs — only when template selected */}
          {selectedTemplate && (
            <div className="flex gap-1 bg-white/10 rounded-xl p-1">
              {(['fields', 'style'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setLeftTab(tab)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg capitalize transition-all ${
                    leftTab === tab
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-indigo-200 hover:text-white'
                  }`}
                >
                  {tab === 'fields' ? '✦ Fields' : '◈ Style'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Template chip ───────────────────────── */}
        {selectedTemplate && (
          <div className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-indigo-50 border-b border-indigo-100">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-indigo-900 truncate">{selectedTemplate.name}</p>
              <p className="text-[10px] text-indigo-400 capitalize">{selectedTemplate.level} · {selectedTemplate.category}</p>
            </div>
            <button
              onClick={() => setMobileTab('templates')}
              className="md:hidden text-xs text-indigo-500 hover:text-indigo-700 font-semibold"
            >
              Change ›
            </button>
          </div>
        )}

        {/* ── Scrollable content ──────────────────── */}
        <div className="flex-1 overflow-y-auto pb-4">
          {!selectedTemplate ? (
            <EmptyState onBrowse={() => setMobileTab('templates')} />
          ) : leftTab === 'fields' ? (
            <FieldsPanel
              template={selectedTemplate}
              fieldValues={fieldValues}
              hiddenFields={hiddenFields}
              onSetField={setFieldValue}
              onToggleHidden={(key) => { toggleHiddenField(key); trackFieldToggle(key, !hiddenFields.includes(key)) }}
            />
          ) : (
            <StylePanel
              styleOverrides={styleOverrides}
              onSet={(key, val) => { setStyleOverride(key, val); trackStyleChange(key, val as string | number) }}
              onClear={clearStyleOverride}
              onReset={() => { resetStyleOverrides(); trackStyleReset() }}
              resolvedStyle={resolvedStyle}
            />
          )}
        </div>

        {/* ── Footer ──────────────────────────────── */}
        <div className="flex-shrink-0 px-5 py-3 border-t border-gray-100 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-gray-400 leading-tight">
              Built by{' '}
              <a
                href="https://linkedin.com/in/rakeshgangani"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-gray-600 hover:text-indigo-600 transition-colors"
              >
                Rakesh Gangani
              </a>
            </span>
            <div className="flex items-center gap-3">
              {/* LinkedIn */}
              <a
                href="https://linkedin.com/in/rakeshgangani"
                target="_blank"
                rel="noopener noreferrer"
                title="LinkedIn"
                className="text-gray-400 hover:text-[#0A66C2] transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
              {/* Email */}
              <a
                href="mailto:rakeshgangani87@gmail.com"
                title="rakeshgangani87@gmail.com"
                className="text-gray-400 hover:text-indigo-600 transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
              </a>
              {/* Website */}
              <a
                href="https://rakeshgangani87.github.io"
                target="_blank"
                rel="noopener noreferrer"
                title="rakeshgangani87.github.io"
                className="text-gray-400 hover:text-indigo-600 transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
              </a>
              {/* GitHub */}
              <a
                href="https://github.com/rakeshgangani87"
                target="_blank"
                rel="noopener noreferrer"
                title="GitHub"
                className="text-gray-400 hover:text-gray-800 transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          RIGHT PANEL  —  70%
      ══════════════════════════════════════════════ */}
      <div className={`flex flex-col flex-1 min-w-0 min-h-0
        ${mobileTab !== 'templates' ? 'hidden md:flex' : 'flex'}`}>

        {/* ── Filter bar ──────────────────────────── */}
        <div className="flex-shrink-0 bg-white border-b border-gray-200 shadow-sm px-4 py-3 space-y-2">
          {/* Row 1: search + desktop chips + links */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:flex-none">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm select-none">⌕</span>
              <input
                type="text"
                value={search}
                onChange={e => { setSearch(e.target.value); if (e.target.value) trackSearch(e.target.value) }}
                placeholder="Search templates…"
                className="pl-8 pr-3 py-2 w-full md:w-48 text-sm border border-gray-200 rounded-xl bg-gray-50
                           focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent
                           transition placeholder-gray-300"
              />
            </div>

            {/* Level chips — desktop inline */}
            <div className="hidden md:flex items-center gap-1.5">
              {LEVEL_FILTERS.map(f => (
                <button
                  key={f.value}
                  onClick={() => { setLevelFilter(f.value); trackLevelFilter(f.value) }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-all ${
                    levelFilter === f.value ? f.active : f.inactive
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Count + links — desktop */}
            <div className="hidden md:flex ml-auto items-center gap-3 flex-shrink-0">
              <span className="text-xs text-gray-400">
                {loading ? 'Loading…' : `${filtered.length} template${filtered.length !== 1 ? 's' : ''}`}
              </span>
              <a
                href="/how-to-install.html"
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackHowToInstall}
                className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                title="How to add your signature to Gmail, Outlook, Apple Mail and more"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                How to install
              </a>
              <a
                href="https://github.com/rakeshgangani87/generate-email-signature"
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackViewOnGithub}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-colors"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-gray-700" aria-hidden="true">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
                </svg>
                View on GitHub
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400"><path d="M7 17L17 7M17 7H7M17 7v10"/></svg>
              </a>
            </div>
          </div>

          {/* Row 2: level chips (mobile) + count */}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto">
            {LEVEL_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => { setLevelFilter(f.value); trackLevelFilter(f.value) }}
                className={`flex-shrink-0 px-3 py-1.5 text-xs font-semibold rounded-full transition-all ${
                  levelFilter === f.value ? f.active : f.inactive
                }`}
              >
                {f.label}
              </button>
            ))}
            <span className="ml-auto pl-2 flex-shrink-0 text-xs text-gray-400">
              {loading ? 'Loading…' : `${filtered.length}`}
            </span>
          </div>
        </div>

        {/* ── Template grid ───────────────────────── */}
        <div className="flex-1 overflow-y-auto px-4 py-4 md:px-5 md:py-5">
          {loading ? (
            <LoadingSkeleton />
          ) : filtered.length === 0 ? (
            <EmptySearch query={search} onClear={() => { setSearch(''); setLevelFilter('all') }} />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map(t => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  isSelected={selectedTemplateId === t.id}
                  isFavorite={favorites.includes(t.id)}
                  onSelect={handleSelect}
                  onFavorite={(id) => { toggleFavorite(id); trackTemplateFavorite(id, favorites.includes(id) ? 'remove' : 'add') }}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Live preview — desktop only ─────────── */}
        <div className="hidden md:flex flex-shrink-0 flex-col bg-white" style={{ height: previewHeight }}>
          {/* ── Drag handle ── */}
          <div
            onMouseDown={onDragStart}
            className="flex-shrink-0 h-2.5 flex items-center justify-center cursor-ns-resize group border-t-2 border-gray-100 hover:border-indigo-300 transition-colors"
          >
            <div className="w-8 h-1 rounded-full bg-gray-200 group-hover:bg-indigo-400 transition-colors" />
          </div>
          {/* Toolbar row */}
          <div className="flex-shrink-0 flex items-center gap-2 px-3 py-2 border-y border-gray-100">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-widest hidden lg:block">Preview</span>

            {renderResult && (
              <>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full whitespace-nowrap ${
                  charState === 'over' ? 'bg-red-100 text-red-600' :
                  charState === 'warn' ? 'bg-amber-100 text-amber-700' :
                                        'bg-gray-100 text-gray-400'
                }`}>
                  {charCount.toLocaleString()} ch{charState === 'warn' ? ' ⚠' : charState === 'over' ? ' ✕' : ''}
                </span>

                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    onClick={handleCopySig}
                    className={`whitespace-nowrap px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      copied === 'sig'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    {copied === 'sig' ? '✓ Copied!' : 'Copy Signature'}
                  </button>
                  <button
                    onClick={handleCopyHtml}
                    title="Copy raw HTML"
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                      copied === 'html'
                        ? 'border-emerald-400 text-emerald-600 bg-emerald-50'
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {copied === 'html' ? '✓' : '</>'}
                  </button>
                  <button
                    onClick={() => {
                      if (renderResult && selectedTemplate) {
                        downloadHtml(renderResult.html, selectedTemplate.name)
                        trackDownload(selectedTemplate.id, selectedTemplate.name)
                      }
                    }}
                    title="Download .html"
                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 transition-all"
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => {
                      setShowSource(s => {
                        const next = !s
                        if (selectedTemplate) {
                          next ? trackViewSource(selectedTemplate.id) : trackViewPreview(selectedTemplate.id)
                        }
                        return next
                      })
                    }}
                    title="View HTML source"
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                      showSource
                        ? 'border-indigo-400 text-indigo-600 bg-indigo-50'
                        : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                    }`}
                  >
                    {showSource ? 'Preview' : 'Source'}
                  </button>
                </div>
              </>
            )}

            {!renderResult && (
              <span className="ml-2 text-xs text-gray-300">Select a template to see the preview</span>
            )}
          </div>

          {/* Email compose mock / source view */}
          <div className="flex-1 overflow-auto bg-[#f3f4f6]">
            {renderResult ? (
              showSource ? (
                <div className="h-full bg-gray-900 overflow-auto">
                  <pre className="p-5 text-xs leading-relaxed font-mono whitespace-pre-wrap break-all select-all">
                    <HighlightedHtml html={renderResult.html} />
                  </pre>
                </div>
              ) : (
              <div className="min-w-[640px] h-full flex flex-col">
                {/* Compose chrome */}
                <div className="flex-shrink-0 bg-white border-b border-gray-200 px-4 py-1.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-gray-400 border-b border-gray-100 pb-1">
                    <span className="font-medium text-gray-500 w-10">To</span>
                    <span className="text-gray-300">recipient@example.com</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <span className="font-medium text-gray-500 w-10">Subject</span>
                    <span className="text-gray-300">Re: Follow-up from our meeting</span>
                  </div>
                </div>
                {/* Body area */}
                <div className="flex-1 bg-white px-4 pt-3 pb-0 overflow-auto">
                  <p className="text-xs text-gray-300 mb-4" style={{ fontFamily: 'Arial, sans-serif' }}>
                    Hi there,<br/><br/>
                    Thanks for your time today. Looking forward to working together.
                  </p>
                  {/* Signature separator */}
                  <div className="border-t border-gray-200 pt-3">
                    <div
                      style={{ width: 600, maxWidth: '100%' }}
                      dangerouslySetInnerHTML={{ __html: renderResult.html }}
                    />
                  </div>
                </div>
              </div>
              )
            ) : (
              <div className="h-full flex items-center justify-center">
                <span className="text-sm text-gray-300">Your signature will appear here</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Footer — mobile only ─────────────────── */}
        <div className="md:hidden flex-shrink-0 px-5 py-3 border-t border-gray-100 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-gray-400 leading-tight">
              Built by{' '}
              <a href="https://linkedin.com/in/rakeshgangani" target="_blank" rel="noopener noreferrer" className="font-semibold text-gray-600 hover:text-indigo-600 transition-colors">
                Rakesh Gangani
              </a>
            </span>
            <div className="flex items-center gap-3">
              <a href="https://linkedin.com/in/rakeshgangani" target="_blank" rel="noopener noreferrer" title="LinkedIn" className="text-gray-400 hover:text-[#0A66C2] transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
              </a>
              <a href="mailto:rakeshgangani87@gmail.com" title="rakeshgangani87@gmail.com" className="text-gray-400 hover:text-indigo-600 transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
              </a>
              <a href="https://rakeshgangani87.github.io" target="_blank" rel="noopener noreferrer" title="rakeshgangani87.github.io" className="text-gray-400 hover:text-indigo-600 transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              </a>
              <a href="https://github.com/rakeshgangani87" target="_blank" rel="noopener noreferrer" title="GitHub" className="text-gray-400 hover:text-gray-800 transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>
              </a>
            </div>
          </div>
        </div>
      </div>
      {/* ══════════════════════════════════════════════
          MOBILE PREVIEW PANEL  —  shown on 'preview' tab
      ══════════════════════════════════════════════ */}
      <div className={`md:hidden flex-col flex-1 min-w-0 min-h-0 bg-gray-50
        ${mobileTab !== 'preview' ? 'hidden' : 'flex'}`}>

        {/* Header */}
        <div className="flex-shrink-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-800">Preview</p>
            {selectedTemplate && (
              <p className="text-xs text-gray-400 truncate">{selectedTemplate.name}</p>
            )}
          </div>
          {renderResult && (
            <button
              onClick={() => {
                setShowSource(s => {
                  const next = !s
                  if (selectedTemplate) next ? trackViewSource(selectedTemplate.id) : trackViewPreview(selectedTemplate.id)
                  return next
                })
              }}
              className={`flex-shrink-0 ml-3 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                showSource
                  ? 'border-indigo-400 text-indigo-600 bg-indigo-50'
                  : 'border-gray-200 text-gray-500 bg-white'
              }`}
            >
              {showSource ? 'Preview' : 'Source'}
            </button>
          )}
        </div>

        {/* Signature view */}
        <div className="flex-1 overflow-auto bg-[#f3f4f6]">
          {renderResult ? (
            showSource ? (
              <div className="h-full bg-gray-900 overflow-auto">
                <pre className="p-4 text-xs leading-relaxed font-mono text-gray-100 whitespace-pre-wrap break-all select-all">
                  <HighlightedHtml html={renderResult.html} />
                </pre>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                {/* Compose chrome */}
                <div className="flex-shrink-0 bg-white border-b border-gray-200 px-4 py-1.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-gray-400 border-b border-gray-100 pb-1">
                    <span className="font-medium text-gray-500 w-10">To</span>
                    <span className="text-gray-300">recipient@example.com</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <span className="font-medium text-gray-500 w-10">Subject</span>
                    <span className="text-gray-300">Re: Follow-up from our meeting</span>
                  </div>
                </div>
                {/* Body area */}
                <div className="flex-1 bg-white px-4 pt-3 pb-4 overflow-auto">
                  <p className="text-xs text-gray-300 mb-4" style={{ fontFamily: 'Arial, sans-serif' }}>
                    Hi there,<br/><br/>
                    Thanks for your time today. Looking forward to working together.
                  </p>
                  <div className="border-t border-gray-200 pt-3 overflow-x-auto">
                    <div dangerouslySetInnerHTML={{ __html: renderResult.html }} />
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
              <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-500">No preview yet</p>
                <p className="text-xs text-gray-400 mt-1">Select a template first</p>
              </div>
              <button
                onClick={() => setMobileTab('templates')}
                className="px-5 py-2.5 bg-indigo-600 text-white text-sm font-bold rounded-xl"
              >
                Browse Templates
              </button>
            </div>
          )}
        </div>

        {/* CTA buttons */}
        {renderResult && (
          <div className="flex-shrink-0 p-4 bg-white border-t border-gray-200 space-y-2">
            <button
              onClick={handleCopySig}
              className={`w-full py-3.5 text-sm font-bold rounded-xl transition-all ${
                copied === 'sig'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-indigo-600 active:bg-indigo-700 text-white'
              }`}
            >
              {copied === 'sig' ? '✓ Copied!' : 'Copy Signature'}
            </button>
            <div className="flex gap-2">
              <button
                onClick={handleCopyHtml}
                className={`flex-1 py-3 text-sm font-bold rounded-xl border transition-all ${
                  copied === 'html'
                    ? 'border-emerald-400 text-emerald-600 bg-emerald-50'
                    : 'border-gray-200 text-gray-700 bg-gray-50 active:bg-gray-100'
                }`}
              >
                {copied === 'html' ? '✓ Copied' : 'Copy HTML'}
              </button>
              <button
                onClick={() => {
                  if (renderResult && selectedTemplate) {
                    downloadHtml(renderResult.html, selectedTemplate.name)
                    trackDownload(selectedTemplate.id, selectedTemplate.name)
                  }
                }}
                className="flex-1 py-3 text-sm font-bold rounded-xl border border-gray-200 text-gray-700 bg-gray-50 active:bg-gray-100"
              >
                Download
              </button>
            </div>
          </div>
        )}

        {/* ── Mobile footer ───────────────────────── */}
        <div className="flex-shrink-0 px-5 py-3 border-t border-gray-100 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-gray-400 leading-tight">
              Built by{' '}
              <a
                href="https://linkedin.com/in/rakeshgangani"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-gray-600 hover:text-indigo-600 transition-colors"
              >
                Rakesh Gangani
              </a>
            </span>
            <div className="flex items-center gap-3">
              <a href="https://linkedin.com/in/rakeshgangani" target="_blank" rel="noopener noreferrer" title="LinkedIn" className="text-gray-400 hover:text-[#0A66C2] transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
              </a>
              <a href="mailto:rakeshgangani87@gmail.com" title="rakeshgangani87@gmail.com" className="text-gray-400 hover:text-indigo-600 transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
              </a>
              <a href="https://rakeshgangani87.github.io" target="_blank" rel="noopener noreferrer" title="rakeshgangani87.github.io" className="text-gray-400 hover:text-indigo-600 transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              </a>
              <a href="https://github.com/rakeshgangani87" target="_blank" rel="noopener noreferrer" title="GitHub" className="text-gray-400 hover:text-gray-800 transition-colors">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>
              </a>
            </div>
          </div>
        </div>
      </div>


    </div>
  )
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function EmptyState({ onBrowse }: { onBrowse: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center gap-4">
      <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <rect x="2" y="5" width="24" height="18" rx="3" stroke="#6366f1" strokeWidth="1.8"/>
          <path d="M2 9l12 7 12-7" stroke="#6366f1" strokeWidth="1.8" strokeLinecap="round"/>
        </svg>
      </div>
      <div>
        <p className="text-sm font-bold text-gray-700">Pick a template</p>
        <p className="text-xs text-gray-400 mt-1 leading-relaxed">
          Choose from {'{'}100+{'}'} designs on the right, then fill in your details here.
        </p>
      </div>
      <button
        onClick={onBrowse}
        className="md:hidden px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl"
      >
        Browse Templates →
      </button>
    </div>
  )
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  )
}

function FieldsPanel({
  template,
  fieldValues,
  hiddenFields,
  onSetField,
  onToggleHidden
}: {
  template: { fields: { key: string; label: string; type: string; required?: boolean; placeholder?: string; default?: string; maxLength?: number }[] }
  fieldValues: Record<string, string>
  hiddenFields: string[]
  onSetField: (key: string, val: string) => void
  onToggleHidden: (key: string) => void
}) {
  const editableFields = template.fields.filter(f => !['color', 'toggle'].includes(f.type))

  return (
    <div className="px-4 py-4 space-y-4">
      {editableFields.map(field => {
        const isHidden = hiddenFields.includes(field.key)
        return (
          <div key={field.key}>
            <div className="flex items-center justify-between mb-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 uppercase tracking-widest">
                <span className="text-gray-300 font-mono text-xs">{FIELD_ICONS[field.type] ?? '·'}</span>
                {field.label}
                {field.required && <span className="text-rose-400 font-semibold normal-case tracking-normal text-[10px]">required</span>}
              </label>
              <button
                type="button"
                onClick={() => onToggleHidden(field.key)}
                title={isHidden ? 'Show in signature' : 'Hide from signature'}
                className={`flex-shrink-0 p-1 rounded-md transition-colors ${
                  isHidden
                    ? 'text-gray-300 hover:text-gray-500 hover:bg-gray-100'
                    : 'text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50'
                }`}
              >
                <EyeIcon visible={!isHidden} />
              </button>
            </div>

            <div className={isHidden ? 'opacity-40 pointer-events-none select-none' : ''}>
              {field.type === 'textarea' ? (
                <textarea
                  value={fieldValues[field.key] ?? field.default ?? ''}
                  onChange={e => onSetField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50
                             focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent
                             transition resize-none placeholder-gray-300"
                />
              ) : field.type === 'image' ? (
                <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-3 py-2.5
                                hover:border-indigo-300 transition-colors group">
                  <input
                    type="url"
                    value={fieldValues[field.key] ?? ''}
                    onChange={e => onSetField(field.key, e.target.value)}
                    placeholder="Paste image URL…"
                    className="w-full bg-transparent text-sm text-gray-700 placeholder-gray-300 focus:outline-none"
                  />
                  {fieldValues[field.key] && (
                    <img
                      src={fieldValues[field.key]}
                      alt="preview"
                      className="mt-2 h-10 w-10 object-cover rounded-lg border border-gray-200"
                      onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  )}
                </div>
              ) : (
                <input
                  type={
                    field.type === 'email' ? 'email' :
                    field.type === 'url'   ? 'url'   :
                    field.type === 'phone' ? 'tel'   : 'text'
                  }
                  value={fieldValues[field.key] ?? field.default ?? ''}
                  onChange={e => onSetField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  maxLength={field.maxLength}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50
                             focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent
                             transition placeholder-gray-300"
                />
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StylePanel({
  styleOverrides,
  onSet,
  onClear,
  onReset,
  resolvedStyle
}: {
  styleOverrides: Partial<Record<string, unknown>>
  onSet: (key: keyof import('./lib/schema').Styles, value: string | number) => void
  onClear: (key: keyof import('./lib/schema').Styles) => void
  onReset: () => void
  resolvedStyle: (key: keyof import('./lib/schema').Styles) => string | number
}) {
  const fontSize = Number(resolvedStyle('fontSize'))
  const isOverridden = (key: string) => key in styleOverrides

  return (
    <div className="px-4 py-4 space-y-6">

      {/* ── Typography ───────────────────────── */}
      <section>
        <SectionLabel>Typography</SectionLabel>
        <div className="space-y-3.5">
          <div>
            <FieldLabel>Font Family</FieldLabel>
            <select
              value={String(resolvedStyle('fontFamily'))}
              onChange={e => onSet('fontFamily', e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50
                         focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition"
            >
              {FONTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>

          <div>
            <div className="flex justify-between mb-1.5">
              <FieldLabel>Font Size</FieldLabel>
              <span className="text-xs font-mono text-indigo-500 font-semibold">{fontSize}px</span>
            </div>
            <input
              type="range" min="10" max="20" step="1"
              value={fontSize}
              onChange={e => onSet('fontSize', Number(e.target.value))}
              className="w-full accent-indigo-600 h-1.5"
            />
            <div className="flex justify-between text-[10px] text-gray-300 mt-0.5">
              <span>10</span><span>20</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Colors ───────────────────────────── */}
      <section>
        <SectionLabel>Colors</SectionLabel>
        <div className="space-y-2.5">
          <ColorRow label="Primary"   colorKey="primaryColor"   resolvedStyle={resolvedStyle} isOverridden={isOverridden} onSet={onSet} onClear={onClear} />
          <ColorRow label="Secondary" colorKey="secondaryColor" resolvedStyle={resolvedStyle} isOverridden={isOverridden} onSet={onSet} onClear={onClear} />
          <ColorRow label="Divider"   colorKey="dividerColor"   resolvedStyle={resolvedStyle} isOverridden={isOverridden} onSet={onSet} onClear={onClear} />
        </div>
      </section>

      {/* ── Divider style ────────────────────── */}
      <section>
        <SectionLabel>Divider</SectionLabel>
        <div className="flex gap-2">
          {(['solid', 'dashed', 'dotted'] as const).map(s => (
            <button
              key={s}
              onClick={() => onSet('dividerStyle', s)}
              className={`flex-1 py-2 text-xs font-semibold rounded-xl border capitalize transition-all ${
                resolvedStyle('dividerStyle') === s
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {/* ── Background ───────────────────────── */}
      <section>
        <SectionLabel>Background</SectionLabel>
        <div className="space-y-2.5">
          <ColorRow
            label="Background Color"
            colorKey="backgroundColor"
            resolvedStyle={resolvedStyle}
            isOverridden={isOverridden}
            onSet={onSet}
            onClear={onClear}
            allowClear
          />

          {/* Preset background images */}
          <div>
            <FieldLabel>Background Presets</FieldLabel>
            <div className="grid grid-cols-3 gap-1.5">
              {BG_PRESETS.map(p => {
                const active = String(resolvedStyle('backgroundImageUrl')) === p.url
                return (
                  <button
                    key={p.url}
                    type="button"
                    title={p.label}
                    onClick={() => active ? onSet('backgroundImageUrl', '') : onSet('backgroundImageUrl', p.url)}
                    className={`relative h-10 rounded-lg overflow-hidden border-2 transition-all ${
                      active ? 'border-indigo-500 ring-1 ring-indigo-300' : 'border-gray-200 hover:border-gray-300'
                    }`}
                    style={{ backgroundImage: `url(${p.url})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
                  >
                    {active && (
                      <span className="absolute inset-0 flex items-center justify-center bg-indigo-500/20 text-indigo-700 text-[10px] font-bold">✓</span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <FieldLabel>Custom Background Image URL</FieldLabel>
            <input
              type="url"
              value={String(resolvedStyle('backgroundImageUrl') || '')}
              onChange={e => onSet('backgroundImageUrl', e.target.value)}
              placeholder="https://example.com/bg.jpg"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-gray-50
                         focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition
                         placeholder-gray-300"
            />
          </div>
        </div>
      </section>

      {/* ── Reset ────────────────────────────── */}
      <button
        onClick={onReset}
        className="w-full py-2 text-xs font-semibold text-gray-400 hover:text-gray-600
                   border border-dashed border-gray-200 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition"
      >
        Reset to Template Defaults
      </button>
    </div>
  )
}

// ─── Tiny helpers ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2.5">{children}</p>
  )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold text-gray-600 mb-1.5">{children}</p>
  )
}

function ColorRow({
  label, colorKey, resolvedStyle, isOverridden, onSet, onClear, allowClear
}: {
  label: string
  colorKey: keyof import('./lib/schema').Styles
  resolvedStyle: (key: keyof import('./lib/schema').Styles) => string | number
  isOverridden: (key: string) => boolean
  onSet: (key: keyof import('./lib/schema').Styles, value: string) => void
  onClear: (key: keyof import('./lib/schema').Styles) => void
  allowClear?: boolean
}) {
  const value = String(resolvedStyle(colorKey) || '')
  const hasValue = value && value !== ''

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-gray-600">{label}</span>
      <div className="flex items-center gap-2">
        {hasValue && (
          <code className="text-[10px] font-mono text-gray-400">{value}</code>
        )}
        <div className="relative">
          <input
            type="color"
            value={hasValue ? value : '#ffffff'}
            onChange={e => onSet(colorKey, e.target.value)}
            className="w-8 h-8 rounded-lg border border-gray-200 cursor-pointer p-0.5 bg-gray-50"
          />
        </div>
        {(allowClear || isOverridden(colorKey)) && hasValue && (
          <button
            onClick={() => onClear(colorKey)}
            className="text-gray-300 hover:text-gray-500 text-sm leading-none"
            title="Reset to default"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 animate-pulse">
          <div className="h-36 bg-gradient-to-br from-gray-100 to-gray-50" />
          <div className="p-3 space-y-2">
            <div className="h-3 bg-gray-100 rounded-full w-3/4" />
            <div className="h-2.5 bg-gray-100 rounded-full w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptySearch({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-3 text-center">
      <div className="text-5xl opacity-30">⬡</div>
      <div>
        <p className="text-sm font-bold text-gray-700">No results</p>
        <p className="text-xs text-gray-400 mt-1">"{query}" didn't match any templates</p>
      </div>
      <button onClick={onClear} className="text-xs text-indigo-600 hover:underline font-semibold">
        Clear filters
      </button>
    </div>
  )
}
