import { describe, it, expect } from 'vitest'
import { TemplateSchema } from '@/lib/schema'

const templateModules = import.meta.glob('../templates/**/*.json', { eager: true })

describe('Template schema validation', () => {
  for (const [path, mod] of Object.entries(templateModules)) {
    it(`validates ${path}`, () => {
      const result = TemplateSchema.safeParse((mod as { default: unknown }).default)
      if (!result.success) {
        console.error(path, result.error.issues)
      }
      expect(result.success).toBe(true)
    })
  }
})
