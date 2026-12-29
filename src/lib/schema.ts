import { z } from 'zod'

export const FieldTypeSchema = z.enum([
  'text', 'email', 'phone', 'url', 'image',
  'textarea', 'select', 'social', 'color',
  'toggle', 'repeater'
])

export const BlockTypeSchema = z.enum([
  'table', 'row', 'column', 'text',
  'image', 'divider', 'social', 'button',
  'banner', 'disclaimer'
])

export const TemplateFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: FieldTypeSchema,
  required: z.boolean().optional(),
  placeholder: z.string().optional(),
  default: z.string().optional(),
  maxLength: z.number().optional(),
  options: z.array(z.string()).optional(),
  accept: z.array(z.string()).optional()
})

export type LayoutBlock = {
  type: z.infer<typeof BlockTypeSchema>
  attrs?: Record<string, unknown>
  children?: LayoutBlock[]
}

export const LayoutBlockSchema: z.ZodType<LayoutBlock> = z.lazy(() =>
  z.object({
    type: BlockTypeSchema,
    attrs: z.record(z.string(), z.unknown()).optional(),
    children: z.array(LayoutBlockSchema).optional()
  })
)

export const StylesSchema = z.object({
  primaryColor: z.string(),
  secondaryColor: z.string(),
  fontFamily: z.string(),
  fontSize: z.number(),
  lineHeight: z.number(),
  dividerColor: z.string(),
  dividerStyle: z.enum(['solid', 'dashed', 'dotted']),
  photoShape: z.enum(['square', 'rounded', 'circle']),
  iconStyle: z.enum(['color', 'mono', 'outline']),
  spacing: z.number(),
  // Optional with defaults so existing templates don't break
  backgroundColor: z.string().default(''),
  backgroundImageUrl: z.string().default('')
})

export const TemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  level: z.enum(['simple', 'standard', 'professional', 'advanced']),
  audience: z.array(z.string()).min(1),
  tags: z.array(z.string()),
  fields: z.array(TemplateFieldSchema).min(1),
  layout: LayoutBlockSchema,
  styles: StylesSchema,
  settings: z.object({
    userCanChange: z.array(z.string())
  })
})

export type TemplateField = z.infer<typeof TemplateFieldSchema>
export type Template = z.infer<typeof TemplateSchema>
export type Styles = z.infer<typeof StylesSchema>
