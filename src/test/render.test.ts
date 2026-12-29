import { describe, it, expect } from 'vitest'
import { TemplateSchema } from '@/lib/schema'
import { renderSignature } from '@/renderer/renderSignature'

const templateModules = import.meta.glob('../templates/**/*.json', { eager: true })

const sampleValues: Record<string, string> = {
  fullName: 'Jane Smith',
  jobTitle: 'Product Designer',
  company: 'Acme Inc',
  department: 'Design',
  email: 'jane@acme.com',
  phone: '+1 555 000 0000',
  officePhone: '+1 555 111 0000',
  fax: '+1 555 222 0000',
  website: 'https://acme.com',
  ctaUrl: 'https://calendly.com/jane',
  ctaLabel: 'Book a Call',
  address: '123 Main St, New York, NY 10001',
  office1Address: '100 Main St, New York, NY 10001',
  office2Address: '200 State St, Chicago, IL 60601',
  credentials: 'JD, MBA',
  disclaimer: 'This email is confidential.',
  social_linkedin: 'https://linkedin.com/in/jane',
  social_twitter: 'https://twitter.com/jane',
  social_github: 'https://github.com/jane',
  social_instagram: 'https://instagram.com/jane',
  social_facebook: 'https://facebook.com/jane',
}

describe('Renderer email rules', () => {
  for (const [path, mod] of Object.entries(templateModules)) {
    describe(`Template: ${path}`, () => {
      it('parses and renders without throwing', () => {
        const result = TemplateSchema.safeParse((mod as { default: unknown }).default)
        expect(result.success).toBe(true)
        if (!result.success) return
        expect(() => renderSignature(result.data, sampleValues)).not.toThrow()
      })

      it('output has no <div> or <style> tags', () => {
        const result = TemplateSchema.safeParse((mod as { default: unknown }).default)
        if (!result.success) return
        const { html } = renderSignature(result.data, sampleValues)
        expect(html).not.toMatch(/<div/i)
        expect(html).not.toMatch(/<style/i)
        expect(html).not.toMatch(/<script/i)
      })

      it('stays under 10000 chars with sample data', () => {
        const result = TemplateSchema.safeParse((mod as { default: unknown }).default)
        if (!result.success) return
        const { charCount } = renderSignature(result.data, sampleValues)
        expect(charCount).toBeLessThan(10000)
      })

      it('renders without throwing when no field values given', () => {
        const result = TemplateSchema.safeParse((mod as { default: unknown }).default)
        if (!result.success) return
        expect(() => renderSignature(result.data, {})).not.toThrow()
      })
    })
  }
})
