# AGENTS.md — Email Signature Generator

Instructions for AI coding agents (OpenAI Codex, Devin, etc.) working on this codebase.

## What this project is

A client-side email signature generator. Users pick one of 200 JSON-defined templates, fill in their details, and copy or download a ready-to-paste HTML signature. No login, no backend for the core app. One Netlify serverless function handles optional profile photo uploads.

**Live:** https://generate-email-signature-46v5.netlify.app/

## Development setup

```bash
npm install
npm run dev      # Vite dev server with HMR
npm run build    # Production build → dist/
npm run test     # Vitest unit tests
```

Requires Node 18+. No environment variables needed for local dev — the image upload function uses Netlify-injected credentials that only exist in the deployed environment.

## Project layout

```
src/App.tsx               → Entire UI (single file, ~550 lines)
src/renderer/             → renderSignature.ts: template JSON + values → email HTML
src/store/useStore.ts     → Zustand state (persisted to localStorage)
src/lib/schema.ts         → Zod types for Template, Styles, LayoutBlock
src/lib/escapeHtml.ts     → XSS sanitisation for user input
src/lib/sanitizeUrl.ts    → URL sanitisation (blocks javascript:, data:, etc.)
src/lib/analytics.ts      → GTM event helpers
src/lib/highlightHtml.tsx → HTML formatter + syntax highlighter
src/hooks/useTemplates.ts → Loads all 200 template JSONs via import.meta.glob
src/templates/            → 200 JSON files across simple/ standard/ professional/ advanced/
src/test/                 → Vitest tests (render + schema)
public/                   → Static assets (SVG backgrounds, how-to-install.html)
netlify/functions/        → upload-image.ts serverless function
netlify.toml              → Build + redirect + security header config
```

## Critical rules for generated code

### Security (non-negotiable)
- **Always** wrap user-supplied strings in `escapeHtml()` before inserting into HTML output
- **Always** pass user-supplied URLs through `sanitizeUrl()` before using in `href` or `src`
- Never introduce `eval`, `new Function`, or dynamic `import()` with user input
- Never commit secrets or API keys

### Email HTML constraints
The renderer outputs HTML that must work in Gmail, Outlook, Apple Mail, and Yahoo Mail. These clients have severe CSS limitations:

- **Use only inline styles** — no `<style>` blocks, no CSS classes in generated signatures
- **No flexbox or CSS grid** — use `<table>` layouts exclusively
- **No CSS variables** — resolve values before output
- **No `<script>` tags** in generated output
- Tables must have `cellpadding="0" cellspacing="0" border="0"`

### Template authoring
When creating or modifying template JSON files:
- File path: `src/templates/<level>/<id>.json` (e.g. `src/templates/simple/simple-55.json`)
- Required top-level keys: `id, name, category, level, audience, tags, fields, layout, styles, settings`
- `level` must be one of: `simple | standard | professional | advanced`
- Supported block types in `layout`: `table | row | column | text | image | divider | social | button | banner | disclaimer`
- Interpolation syntax in `attrs`: `{styles.primaryColor}`, `{fieldKey}`, `{styles.fontFamily}`
- Run `npm run test` after adding templates — schema tests will catch invalid JSON

### State management
- Read state via `useStore()` hook
- Write state only through the store's setter methods
- Store is persisted automatically — do not add manual localStorage calls

### Analytics
When adding new user interactions, add a tracking call:
1. Add a typed export function to `src/lib/analytics.ts`
2. Call it at the interaction site in `App.tsx`
3. It will push to `window.dataLayer` for GTM to pick up

## Running tests

```bash
npm run test         # All tests
npm run coverage     # With coverage report
```

Tests are in `src/test/`. They test the schema validator and the HTML renderer — no browser or DOM required. When adding a new block type to the renderer, add a corresponding test case in `render.test.ts`.

## Deployment

Merge to `main` → Netlify auto-builds and deploys. No manual steps. The `dist/` directory is the build output. `public/` files (backgrounds, how-to-install.html) are copied directly to dist without processing.
