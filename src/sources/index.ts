import type { JourneyForm } from '../domain/journey'

export type SourceOption = {
  id: string
  origin: string
  field: string
}

export type SourceContext = {
  target: JourneyForm
  forms: readonly JourneyForm[]
  dependencies: {
    direct: ReadonlySet<string>
    transitive: ReadonlySet<string>
  }
}

export type SourceProvider = {
  id: string
  label: string
  getOptions: (context: SourceContext) => readonly SourceOption[]
}

function formOptions(forms: readonly JourneyForm[], allowedIds: ReadonlySet<string>) {
  return forms.filter(form => allowedIds.has(form.id)).flatMap(form =>
    form.fields.map(field => ({
      id: JSON.stringify([form.id, field.id]),
      origin: form.name,
      field: field.label,
    })),
  )
}

export const registeredProviders: readonly SourceProvider[] = [
  {
    id: 'direct',
    label: 'Direct dependencies',
    getOptions: ({ forms, dependencies }) => formOptions(forms, dependencies.direct),
  },
  {
    id: 'transitive',
    label: 'Transitive dependencies',
    getOptions: ({ forms, dependencies }) => formOptions(forms, dependencies.transitive),
  },
  {
    id: 'global',
    label: 'Global data',
    getOptions: () => [
      { id: 'organization-name', origin: 'Organization', field: 'Display name' },
      { id: 'journey-reference', origin: 'Journey', field: 'Reference number' },
    ],
  },
]

export function configureProviders(
  registry: readonly SourceProvider[],
  setting: string | undefined,
): readonly SourceProvider[] {
  if (setting === undefined) return registry
  const ids = new Set(setting.split(',').map(id => id.trim()).filter(Boolean))
  const byId = new Map(registry.map(provider => [provider.id, provider]))
  return [...ids].map(id => {
    const provider = byId.get(id)
    if (!provider) throw new Error(`Unknown prefill source “${id}”. Check VITE_PREFILL_SOURCES.`)
    return provider
  })
}

export function sourceGroups(providers: readonly SourceProvider[], context: SourceContext) {
  return providers.map(provider => ({
    id: provider.id,
    label: provider.label,
    options: provider.getOptions(context),
  }))
}

export type SourceRef = { providerId: string; optionId: string }
export type SourceGroup = ReturnType<typeof sourceGroups>[number]

export function resolveSource(groups: readonly SourceGroup[], ref: SourceRef) {
  return groups.find(group => group.id === ref.providerId)?.options
    .find(option => option.id === ref.optionId)
}

export type Mappings = ReadonlyMap<string, ReadonlyMap<string, SourceRef>>

export function updateMapping(
  mappings: Mappings,
  formId: string,
  fieldId: string,
  source: SourceRef | null,
): Mappings {
  const next = new Map(mappings)
  const fields = new Map(next.get(formId))
  if (source) fields.set(fieldId, source)
  else fields.delete(fieldId)
  if (fields.size > 0) next.set(formId, fields)
  else next.delete(formId)
  return next
}

const STORAGE_KEY = 'journey-builder.mappings'

export function serializeMappings(mappings: Mappings): string {
  return JSON.stringify([...mappings].map(([formId, fields]) => [formId, [...fields]]))
}

/** Reads back a serialized map, discarding anything that is not a well formed entry. */
export function parseMappings(raw: string | null): Mappings {
  if (!raw) return new Map()
  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return new Map()
  }
  if (!Array.isArray(payload)) return new Map()

  const mappings = new Map<string, Map<string, SourceRef>>()
  for (const entry of payload) {
    if (!Array.isArray(entry) || entry.length !== 2) continue
    const [formId, fields] = entry
    if (typeof formId !== 'string' || !Array.isArray(fields)) continue

    const parsed = new Map<string, SourceRef>()
    for (const field of fields) {
      if (!Array.isArray(field) || field.length !== 2) continue
      const [fieldId, reference] = field
      if (typeof fieldId !== 'string' || reference === null || typeof reference !== 'object') continue
      const { providerId, optionId } = reference as Record<string, unknown>
      if (typeof providerId !== 'string' || typeof optionId !== 'string') continue
      parsed.set(fieldId, { providerId, optionId })
    }
    if (parsed.size > 0) mappings.set(formId, parsed)
  }
  return mappings
}

/**
 * Browser storage for mappings. The supplied mock exposes a graph read endpoint
 * only, so edits live in the browser. Swapping this pair for an API call is the
 * single change needed to persist them server side.
 */
export function loadMappings(storage?: Storage): Mappings {
  try {
    return parseMappings((storage ?? globalThis.localStorage)?.getItem(STORAGE_KEY) ?? null)
  } catch {
    return new Map()
  }
}

export function saveMappings(
  mappings: Mappings,
  storage?: Storage,
): void {
  try {
    (storage ?? globalThis.localStorage)?.setItem(STORAGE_KEY, serializeMappings(mappings))
  } catch {
    // A private window or a full quota must not break editing.
  }
}
