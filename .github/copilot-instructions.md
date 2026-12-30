# GitHub Copilot Instructions

## Project
Email signature generator — React 19, TypeScript 7, Tailwind CSS 3, Vite 8, Netlify.

200 JSON-defined templates render to email-safe inline-style HTML via `src/renderer/renderSignature.ts`. State is managed by Zustand (`src/store/useStore.ts`). The entire UI is in `src/App.tsx`.

## Code patterns to follow

### Tailwind only for UI
```tsx
// ✓ correct
<div className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-gray-600">

// ✗ wrong — no CSS modules, no inline style objects for UI
<div style={{ display: 'flex', gap: '8px' }}>
```

### Inline styles only for email HTML
```ts
// ✓ correct — email clients strip class-based styles
`<td style="padding:12px;font-family:Arial,sans-serif;">`

// ✗ wrong — class names don't work in Gmail/Outlook
`<td class="p-3 font-sans">`
```

### Always sanitise user input
```ts
import { escapeHtml } from '@/lib/escapeHtml'
import { sanitizeUrl } from '@/lib/sanitizeUrl'

// ✓
const html = `<p>${escapeHtml(fieldValues.fullName)}</p>`
const href = sanitizeUrl(fieldValues.website)

// ✗ — XSS risk
const html = `<p>${fieldValues.fullName}</p>`
```

### Zustand state updates
```ts
// ✓ use setters
const { setFieldValue, setStyleOverride } = useStore()
setFieldValue('fullName', 'Jane Smith')

// ✗ don't reach into store internals
useStore.setState({ fieldValues: { fullName: 'Jane' } })
```

### Analytics events
```ts
import { trackCopySignature } from '@/lib/analytics'

// call at the interaction site
trackCopySignature(template.id, template.name)
```

## Template JSON interpolation tokens
In `attrs.style` and `attrs.href` values:
- `{styles.primaryColor}` → resolves to effective style value
- `{styles.fontFamily}` → effective font
- `{fieldKey}` → user-entered field value (e.g. `{email}`, `{fullName}`)

## Supported layout block types
`table | row | column | text | image | divider | social | button | banner | disclaimer`

## File locations
- Templates: `src/templates/<level>/<id>.json`
- Renderer: `src/renderer/renderSignature.ts`
- Schema types: `src/lib/schema.ts`
- Analytics: `src/lib/analytics.ts`
- State: `src/store/useStore.ts`
