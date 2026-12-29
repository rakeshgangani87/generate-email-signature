import { useMemo } from 'react'
import type { Template } from '../lib/schema'
import { renderSignature } from '../renderer/renderSignature'

const SAMPLE: Record<string, string> = {
  fullName: 'Alex Johnson',
  jobTitle: 'Product Manager',
  company: 'Acme Corp',
  department: 'Marketing',
  email: 'alex@acme.com',
  phone: '+1 555 000 0000',
  officePhone: '+1 555 111 0000',
  fax: '+1 555 222 0000',
  website: 'https://acme.com',
  ctaUrl: 'https://calendly.com/alex',
  ctaLabel: 'Book a Call',
  address: '123 Main St, New York, NY 10001',
  office1Address: '100 Main St, New York, NY 10001',
  office2Address: '200 State St, Chicago, IL 60601',
  credentials: 'MBA',
  disclaimer: 'This message is confidential.',
  social_linkedin: 'https://linkedin.com/in/alex',
  social_twitter: 'https://twitter.com/alex',
  social_github: 'https://github.com/alex',
  social_instagram: 'https://instagram.com/alex',
  social_facebook: 'https://facebook.com/alex',
}

const LEVEL_META: Record<string, { label: string; bg: string; text: string; cardCls: string; ring: string }> = {
  simple:       { label: 'Simple',       bg: 'bg-emerald-100', text: 'text-emerald-700', cardCls: 'card-simple',       ring: 'ring-emerald-500' },
  standard:     { label: 'Standard',     bg: 'bg-blue-100',    text: 'text-blue-700',    cardCls: 'card-standard',     ring: 'ring-blue-500' },
  professional: { label: 'Professional', bg: 'bg-violet-100',  text: 'text-violet-700',  cardCls: 'card-professional', ring: 'ring-violet-500' },
  advanced:     { label: 'Advanced',     bg: 'bg-amber-100',   text: 'text-amber-700',   cardCls: 'card-advanced',     ring: 'ring-amber-500' },
}

interface Props {
  template: Template
  isSelected: boolean
  isFavorite: boolean
  onSelect: (id: string) => void
  onFavorite: (id: string) => void
}

export function TemplateCard({ template, isSelected, isFavorite, onSelect, onFavorite }: Props) {
  const meta = LEVEL_META[template.level] ?? LEVEL_META.simple
  const preview = useMemo(() => renderSignature(template, SAMPLE), [template])

  return (
    <button
      type="button"
      onClick={() => onSelect(template.id)}
      className={`
        group relative w-full text-left bg-white rounded-2xl overflow-hidden transition-all duration-200
        hover:-translate-y-0.5 cursor-pointer
        ${isSelected
          ? `ring-2 ${meta.ring} shadow-xl`
          : `shadow-sm border border-gray-100 ${meta.cardCls}`
        }
      `}
    >
      {/* Selected indicator bar */}
      {isSelected && (
        <div className={`absolute top-0 left-0 right-0 h-0.5 ${meta.bg.replace('bg-', 'bg-').replace('-100', '-500')}`} />
      )}

      {/* Mini signature preview */}
      <div className="sig-preview-wrap h-36 bg-gradient-to-br from-slate-50 to-gray-100 border-b border-gray-100">
        <div
          className="sig-preview-inner absolute top-3 left-3"
          style={{ transform: 'scale(0.44)', width: 'calc(100% / 0.44 - 14px)' }}
          dangerouslySetInnerHTML={{ __html: preview.html || '<p style="font-family:Arial;font-size:13px;color:#9ca3af;">Preview unavailable</p>' }}
        />
        {/* Soft fade at bottom so preview doesn't clip harshly */}
        <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-gray-50/80 to-transparent pointer-events-none" />
      </div>

      {/* Card footer */}
      <div className="px-3 py-2.5">
        <div className="flex items-start justify-between gap-1">
          <h3 className="text-sm font-semibold text-gray-900 leading-tight truncate pr-1">{template.name}</h3>
          <button
            type="button"
            aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={e => { e.stopPropagation(); onFavorite(template.id) }}
            className={`flex-shrink-0 text-base leading-none transition-colors ${
              isFavorite ? 'text-amber-400' : 'text-gray-200 group-hover:text-gray-300'
            }`}
          >
            {isFavorite ? '★' : '☆'}
          </button>
        </div>
        <div className="flex items-center gap-1.5 mt-1.5">
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${meta.bg} ${meta.text}`}>
            {meta.label}
          </span>
          <span className="text-[11px] text-gray-400 capitalize truncate">{template.category}</span>
        </div>
      </div>
    </button>
  )
}
