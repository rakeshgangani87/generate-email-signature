# Email Signature Generator — Claude Code Instructions

## Project Overview

A fully client-side email signature generator with 200 professionally designed templates. No backend required for the core app — users pick a template, fill in fields, and copy/download the resulting HTML. A Netlify serverless function handles optional profile photo uploads.

**Live:** https://generate-email-signature-46v5.netlify.app/
**Repo:** https://github.com/rakeshgangani87/generate-email-signature

---

## Tech Stack

| Layer | Tool |
|---|---|
| UI | React 19, TypeScript 7, Tailwind CSS 3 |
| State | Zustand 5 (persisted to localStorage) |
| Validation | Zod 4 |
| Build | Vite 8 |
| Deployment | Netlify (auto-deploy on push to `main`) |
| Image storage | Netlify Blobs (via serverless function) |
| Analytics | Google Tag Manager (GTM-5VNWSJC2) |

---

## Commands

```bash
npm run dev        # Start dev server (Vite HMR)
npm run build      # tsc + vite build → dist/
npm run preview    # Preview production build locally
npm run test       # Run tests once (Vitest)
npm run test:watch # Watch mode
npm run coverage   # Coverage report
```

---

## Directory Structure

```
src/
├── App.tsx                   # Entire UI — single component file (~500 lines)
├── main.tsx                  # React root mount
├── index.css                 # Global styles (minimal — Tailwind handles most)
├── components/
│   └── TemplateCard.tsx      # Template grid card with mini preview + favourite
├── hooks/
│   └── useTemplates.ts       # Loads & validates all template JSONs via import.meta.glob
├── lib/
│   ├── schema.ts             # Zod schemas: Template, Styles, LayoutBlock, TemplateField
│   ├── fieldRegistry.ts      # Field type metadata
│   ├── escapeHtml.ts         # XSS-safe HTML escaping
│   ├── sanitizeUrl.ts        # URL sanitisation (blocks javascript: etc.)
│   ├── highlightHtml.tsx     # HTML pretty-printer + syntax highlighter (zero deps)
│   └── analytics.ts          # GTM event helpers (trackTemplateSelect, etc.)
├── renderer/
│   └── renderSignature.ts    # Converts template JSON + field values → HTML string
├── store/
│   └── useStore.ts           # Zustand store: selectedTemplate, fieldValues, styleOverrides
├── templates/
│   ├── simple/               # ~52 templates (minimal fields, no photo)
│   ├── standard/             # ~62 templates (social icons, more fields)
│   ├── professional/         # ~52 templates (photo, CTA button, dividers)
│   └── advanced/             # ~42 templates (banner image, disclaimer, multi-CTA)
└── test/
    ├── render.test.ts        # Rendering smoke tests
    ├── schema.test.ts        # Schema validation tests
    └── setup.ts

public/
├── backgrounds/              # 12 SVG background presets
└── how-to-install.html       # Standalone install guide (no React, served directly)

netlify/
└── functions/
    └── upload-image.ts       # Serverless: upload photo → Netlify Blobs

netlify.toml                  # Build config + SPA redirect + security headers
```

---

## Architecture

### Template System

Every template is a `.json` file validated against `TemplateSchema` (Zod). Structure:

```jsonc
{
  "id": "simple-03",
  "name": "Corporate Two-Column",
  "category": "corporate",
  "level": "simple",           // simple | standard | professional | advanced
  "audience": ["corporate"],
  "tags": ["two-column"],
  "fields": [
    { "key": "fullName", "label": "Full Name", "type": "text", "required": true }
  ],
  "layout": {
    "type": "table",           // Block types: table | row | column | text |
    "children": [...]          //   image | divider | social | button | banner | disclaimer
  },
  "styles": {
    "primaryColor": "#1e3a5f",
    "fontFamily": "Calibri, Arial, sans-serif",
    "fontSize": 13,
    "dividerStyle": "solid",   // solid | dashed | dotted
    "photoShape": "square",    // square | rounded | circle
    "iconStyle": "color"       // color | mono | outline
    // ... see StylesSchema in schema.ts for full list
  },
  "settings": {
    "userCanChange": ["primaryColor", "fontFamily"]
  }
}
```

Style values support interpolation tokens: `{styles.primaryColor}`, `{styles.fontFamily}`, `{fieldKey}`.

### Rendering Pipeline

```
Template JSON + fieldValues + styleOverrides
         ↓
  renderSignature() → renderBlock() (recursive)
         ↓
  HTML string (email-safe, inline styles only)
         ↓
  dangerouslySetInnerHTML in preview  |  copy to clipboard  |  download .html
```

The renderer in `src/renderer/renderSignature.ts` handles all 10 block types. It never uses CSS classes — only inline styles — so the output works in Gmail, Outlook, Apple Mail, etc.

### State Management

Zustand store persisted to `localStorage` under key `email-sig-store`:

| State key | Purpose |
|---|---|
| `selectedTemplateId` | Which template is active |
| `fieldValues` | User-entered values (name, email, etc.) |
| `styleOverrides` | Per-session style customisations |
| `favorites` | Starred template IDs |
| `hiddenFields` | Fields the user toggled off |

### Image Uploads

The `upload-image` Netlify function accepts `multipart/form-data`, validates MIME type from buffer magic bytes (not Content-Type header), enforces 2 MB limit, rate-limits to 10 req/60 s per IP, and stores in Netlify Blobs store `signature-images`.

---

## Key Conventions

### Code style
- **No comments** unless the WHY is non-obvious. Identifiers document the WHAT.
- Tailwind utility classes only — no custom CSS except `src/index.css` for global resets.
- `useCallback`/`useMemo` only where there's a real perf reason (avoid premature memoisation).
- All HTML output must use `escapeHtml()` for user values and `sanitizeUrl()` for URLs.

### Adding a new template
1. Create `src/templates/<level>/<level>-<number>.json`
2. Follow the existing JSON schema (validate mentally against `schema.ts`)
3. Use only supported block types: `table | row | column | text | image | divider | social | button | banner | disclaimer`
4. Use `{styles.X}` and `{fieldKey}` interpolation tokens in `attrs.style` and `attrs.href`
5. Run `npm run test` — the schema tests will catch malformed templates

### Adding analytics events
All events go through `src/lib/analytics.ts`. Add a typed export function there, then call it at the interaction site in `App.tsx`. All events push to `window.dataLayer` for GTM to pick up.

### Modifying styles
Tailwind classes live inline in JSX. The app has no separate CSS modules. `src/index.css` only sets base resets. Do not add component-scoped stylesheets.

---

## Analytics Events (GTM: GTM-5VNWSJC2)

| Event | Fired when |
|---|---|
| `template_select` | Template card clicked |
| `template_favorite` | Heart toggled |
| `copy_signature` | "Copy Signature" clicked |
| `copy_html` | "</>" clicked |
| `download_signature` | ↓ download clicked |
| `view_source` | "Source" toggled on |
| `view_preview` | "Preview" toggled (back) |
| `level_filter` | Filter chip clicked |
| `search` | Search input changed |
| `how_to_install_click` | "How to install" clicked |
| `view_on_github` | "View on GitHub" clicked |
| `style_change` | Any style override applied |
| `style_reset` | "Reset" clicked |
| `field_toggle` | Field eye-icon toggled |

---

## Deployment

Pushing to `main` auto-deploys via Netlify. The build command is `npm run build` (TypeScript compile + Vite bundle → `dist/`). All routes fall back to `index.html` (SPA mode). The `public/` directory is served as-is — `how-to-install.html` is served directly at `/how-to-install.html` without going through React.

---

## Security Notes

- All user input is passed through `escapeHtml()` before HTML injection.
- All URLs are passed through `sanitizeUrl()` which blocks `javascript:`, `data:`, and other dangerous schemes.
- CSP headers are set in `netlify.toml`.
- The image upload function validates MIME from buffer bytes (not Content-Type) and hard-limits to 2 MB.
- Never store secrets in the frontend — there are none. The only server-side code is `upload-image.ts` which uses Netlify's injected credentials.

---

## Testing

```bash
npm run test         # Schema validation + rendering smoke tests
npm run coverage     # Coverage report (target: renderer and schema)
```

Tests live in `src/test/`. The render tests import templates directly and call `renderSignature()` to verify output contains expected strings — no DOM, no browser.
