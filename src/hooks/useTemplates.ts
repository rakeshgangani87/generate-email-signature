import { useState, useEffect, useCallback } from 'react'
import { TemplateSchema, type Template } from '@/lib/schema'

const templateModules = import.meta.glob('../templates/**/*.json')

interface UseTemplatesReturn {
  templates: Template[]
  loading: boolean
  loadTemplate: (id: string) => Promise<Template | null>
}

export function useTemplates(): UseTemplatesReturn {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const loaded: Template[] = []
      for (const [, importFn] of Object.entries(templateModules)) {
        try {
          const mod = await (importFn as () => Promise<{ default: unknown }>)()
          const parsed = TemplateSchema.safeParse(mod.default)
          if (parsed.success) loaded.push(parsed.data)
          else console.warn('Invalid template:', parsed.error.issues)
        } catch (e) {
          console.error('Failed to load template:', e)
        }
      }
      setTemplates(loaded)
      setLoading(false)
    }
    load()
  }, [])

  const loadTemplate = useCallback(async (id: string): Promise<Template | null> => {
    for (const [path, importFn] of Object.entries(templateModules)) {
      if (path.includes(id)) {
        const mod = await (importFn as () => Promise<{ default: unknown }>)()
        const parsed = TemplateSchema.safeParse(mod.default)
        return parsed.success ? parsed.data : null
      }
    }
    return null
  }, [])

  return { templates, loading, loadTemplate }
}
