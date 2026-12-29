import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Styles } from '@/lib/schema'
interface AppState {
  selectedTemplateId: string | null
  fieldValues: Record<string, string>
  styleOverrides: Partial<Styles>
  favorites: string[]
  hiddenFields: string[]

  setSelectedTemplate: (id: string) => void
  setFieldValue: (key: string, value: string) => void
  setStyleOverride: (key: keyof Styles, value: string | number) => void
  clearStyleOverride: (key: keyof Styles) => void
  resetStyleOverrides: () => void
  toggleFavorite: (id: string) => void
  toggleHiddenField: (key: string) => void
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      selectedTemplateId: null,
      fieldValues: {},
      styleOverrides: {},
      favorites: [],
      hiddenFields: [],

      setSelectedTemplate: (id) => set({ selectedTemplateId: id }),

      setFieldValue: (key, value) =>
        set((state) => ({ fieldValues: { ...state.fieldValues, [key]: value } })),

      setStyleOverride: (key, value) =>
        set((state) => ({ styleOverrides: { ...state.styleOverrides, [key]: value } })),

      clearStyleOverride: (key) =>
        set((state) => {
          const next = { ...state.styleOverrides }
          delete next[key]
          return { styleOverrides: next }
        }),

      resetStyleOverrides: () => set({ styleOverrides: {} }),

      toggleFavorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((f) => f !== id)
            : [...state.favorites, id]
        })),

      toggleHiddenField: (key) =>
        set((state) => ({
          hiddenFields: state.hiddenFields.includes(key)
            ? state.hiddenFields.filter((k) => k !== key)
            : [...state.hiddenFields, key]
        }))
    }),
    { name: 'email-sig-store' }
  )
)
