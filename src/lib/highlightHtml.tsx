import { Fragment } from 'react'

// ─── Pretty-printer ─────────────────────────────────────────────────────────

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
])

const INLINE_ELEMENTS = new Set([
  'a', 'abbr', 'acronym', 'b', 'bdo', 'big', 'br', 'button', 'cite',
  'code', 'dfn', 'em', 'i', 'img', 'input', 'kbd', 'label', 'map',
  'object', 'output', 'q', 's', 'samp', 'select', 'small', 'span',
  'strong', 'sub', 'sup', 'textarea', 'time', 'tt', 'u', 'var',
])

export function formatHtml(html: string): string {
  // Split into raw tokens: tags and text nodes
  const parts = html.split(/(<[^>]*>)/g).filter(Boolean)
  const lines: string[] = []
  let depth = 0

  for (const part of parts) {
    const trimmed = part.trim()
    if (!trimmed) continue

    if (trimmed.startsWith('<!--')) {
      lines.push(indent(depth) + trimmed)
    } else if (trimmed.startsWith('</')) {
      const tag = trimmed.match(/<\/(\w[\w.-]*)/)?.[1]?.toLowerCase()
      if (tag && !INLINE_ELEMENTS.has(tag)) depth = Math.max(0, depth - 1)
      lines.push(indent(depth) + trimmed)
    } else if (trimmed.startsWith('<')) {
      const tag = trimmed.match(/<(\w[\w.-]*)/)?.[1]?.toLowerCase()
      const isVoid   = tag ? VOID_ELEMENTS.has(tag)   : false
      const isInline = tag ? INLINE_ELEMENTS.has(tag) : false
      const isSelfClose = trimmed.endsWith('/>')

      if (isInline) {
        // Append inline elements to the last line if one exists, else new line
        if (lines.length) lines[lines.length - 1] += trimmed
        else lines.push(indent(depth) + trimmed)
      } else {
        lines.push(indent(depth) + trimmed)
        if (!isVoid && !isSelfClose) depth++
      }
    } else {
      // Text node
      const text = trimmed
      if (!text) continue
      if (lines.length) lines[lines.length - 1] += text
      else lines.push(indent(depth) + text)
    }
  }

  return lines.join('\n')
}

function indent(depth: number) {
  return '  '.repeat(depth)
}

// ─── Tokenizer ───────────────────────────────────────────────────────────────

type TokenType =
  | 'comment'
  | 'doctype'
  | 'tagPunct'
  | 'tagName'
  | 'attrName'
  | 'attrEq'
  | 'attrValue'
  | 'text'
  | 'entity'
  | 'ws'

interface Token {
  type: TokenType
  value: string
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = []
  let i = 0

  while (i < html.length) {
    // Comment
    if (html.startsWith('<!--', i)) {
      const end = html.indexOf('-->', i + 4)
      const close = end === -1 ? html.length : end + 3
      tokens.push({ type: 'comment', value: html.slice(i, close) })
      i = close
      continue
    }

    // DOCTYPE
    if (html.startsWith('<!', i)) {
      const end = html.indexOf('>', i)
      const close = end === -1 ? html.length : end + 1
      tokens.push({ type: 'doctype', value: html.slice(i, close) })
      i = close
      continue
    }

    // Tag
    if (html[i] === '<') {
      // Find tag end, respecting quoted attribute values
      let j = i + 1
      let inStr = false
      let strChar = ''
      while (j < html.length) {
        const c = html[j]
        if (inStr) {
          if (c === strChar) inStr = false
        } else if (c === '"' || c === "'") {
          inStr = true; strChar = c
        } else if (c === '>') {
          j++; break
        }
        j++
      }
      parseTag(html.slice(i, j), tokens)
      i = j
      continue
    }

    // Text / entities
    const nextTag = html.indexOf('<', i)
    const textEnd = nextTag === -1 ? html.length : nextTag
    const chunk = html.slice(i, textEnd)
    if (chunk) parseText(chunk, tokens)
    i = textEnd
  }

  return tokens
}

function parseText(text: string, tokens: Token[]) {
  const parts = text.split(/(&[a-zA-Z#\d]+;)/g)
  for (const p of parts) {
    if (!p) continue
    tokens.push(/^&[a-zA-Z#\d]+;$/.test(p)
      ? { type: 'entity', value: p }
      : { type: 'text', value: p })
  }
}

function parseTag(raw: string, tokens: Token[]) {
  let i = 0

  // `<`
  tokens.push({ type: 'tagPunct', value: '<' })
  i++

  // closing `/`
  if (raw[i] === '/') {
    tokens.push({ type: 'tagPunct', value: '/' })
    i++
  }

  // tag name
  const nameM = raw.slice(i).match(/^[\w][\w.-]*/)
  if (nameM) {
    tokens.push({ type: 'tagName', value: nameM[0] })
    i += nameM[0].length
  }

  // attributes
  while (i < raw.length) {
    const rest = raw.slice(i)

    // closing `>` or `/>`
    const closeM = rest.match(/^(\s*)(\/?>)/)
    if (closeM) {
      if (closeM[1]) tokens.push({ type: 'ws', value: closeM[1] })
      tokens.push({ type: 'tagPunct', value: closeM[2] })
      break
    }

    // whitespace
    const wsM = rest.match(/^\s+/)
    if (wsM) {
      tokens.push({ type: 'ws', value: wsM[0] })
      i += wsM[0].length
      continue
    }

    // attribute name
    const attrM = rest.match(/^[\w][\w.:@-]*/)
    if (attrM) {
      tokens.push({ type: 'attrName', value: attrM[0] })
      i += attrM[0].length

      const afterAttr = raw.slice(i)
      const eqM = afterAttr.match(/^(\s*=\s*)/)
      if (eqM) {
        tokens.push({ type: 'attrEq', value: eqM[1] })
        i += eqM[1].length

        const valRest = raw.slice(i)
        if (valRest[0] === '"' || valRest[0] === "'") {
          const q = valRest[0]
          const endQ = valRest.indexOf(q, 1)
          const val = endQ === -1 ? valRest : valRest.slice(0, endQ + 1)
          tokens.push({ type: 'attrValue', value: val })
          i += val.length
        } else {
          const unquoted = valRest.match(/^[^\s>]+/)
          if (unquoted) {
            tokens.push({ type: 'attrValue', value: unquoted[0] })
            i += unquoted[0].length
          }
        }
      }
      continue
    }

    // fallback
    tokens.push({ type: 'text', value: raw[i] })
    i++
  }
}

// ─── Color map ───────────────────────────────────────────────────────────────

const COLOR: Record<TokenType, string> = {
  comment:   'text-gray-500 italic',
  doctype:   'text-gray-500',
  tagPunct:  'text-gray-500',
  tagName:   'text-rose-400',
  attrName:  'text-amber-300',
  attrEq:    'text-gray-400',
  attrValue: 'text-emerald-400',
  text:      'text-gray-200',
  entity:    'text-orange-400',
  ws:        '',
}

// ─── Component ───────────────────────────────────────────────────────────────

export function HighlightedHtml({ html }: { html: string }) {
  const formatted = formatHtml(html)
  const tokens = tokenize(formatted)
  return (
    <code>
      {tokens.map((tok, i) => (
        <Fragment key={i}>
          {COLOR[tok.type]
            ? <span className={COLOR[tok.type]}>{tok.value}</span>
            : tok.value}
        </Fragment>
      ))}
    </code>
  )
}
