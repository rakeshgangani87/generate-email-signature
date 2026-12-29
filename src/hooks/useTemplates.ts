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
      const results = await Promise.allSettled(
        Object.values(templateModules).map(importFn =>
          (importFn as () => Promise<{ default: unknown }>)()
        )
      )
      const loaded: Template[] = []
      for (const result of results) {
        if (result.status === 'rejected') { console.error('Failed to load template:', result.reason); continue }
        const parsed = TemplateSchema.safeParse(result.value.default)
        if (parsed.success) loaded.push(parsed.data)
        else console.warn('Invalid template:', parsed.error.issues)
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
