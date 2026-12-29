export type FieldValues = Record<string, string>

export function mergeFieldValues(
  existing: FieldValues,
  newDefaults: { key: string; default?: string }[]
): FieldValues {
  const merged = { ...existing }
  for (const field of newDefaults) {
    if (!(field.key in merged) && field.default !== undefined) {
      merged[field.key] = field.default
    }
  }
  return merged
}
