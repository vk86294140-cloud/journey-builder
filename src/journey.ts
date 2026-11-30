export type Field = { id: string; label: string }
export type JourneyForm = { id: string; name: string; fields: Field[] }
type Edge = { source: string; target: string }
export type Journey = { name: string; forms: JourneyForm[]; edges: Edge[] }

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Expected an object')
  }
  return value as Record<string, unknown>
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('Expected an array')
  return value
}

function identifier(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Expected a nonempty string')
  return value
}

const defaultGraphUrl =
  'http://localhost:3000/api/v1/1/actions/blueprints/bp_01jk766tckfwx84xjcxazggzyc/graph'

export async function loadJourney(signal: AbortSignal): Promise<Journey> {
  let response: Response
  try {
    response = await fetch(import.meta.env.VITE_GRAPH_URL || defaultGraphUrl, { signal })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('Could not reach the journey API. Check that the mock server is running.')
  }

  if (!response.ok) throw new Error(`The journey API returned HTTP ${response.status}.`)
  try {
    return parseJourney(await response.json())
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('The journey API returned invalid graph data.', { cause: error })
  }
}

export function parseJourney(payload: unknown): Journey {
  const graph = record(payload)
  // Multiple journey nodes can share one form definition.
  const definitions = new Map<string, Field[]>()
  for (const value of list(graph.forms)) {
    const definition = record(value)
    const id = identifier(definition.id)
    if (definitions.has(id)) throw new Error(`Duplicate form definition: ${id}`)
    const schema = record(definition.field_schema)
    const properties = record(schema.properties)
    const fields = Object.entries(properties).flatMap(([fieldId, value]) => {
      const field = record(value)
      // A button has no answer to prefill or use as a source.
      if (field.avantos_type === 'button') return []
      const fallbackLabel = fieldId.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase())
      const label = typeof field.title === 'string' && field.title.trim() ? field.title : fallbackLabel
      return [{ id: fieldId, label }]
    })
    definitions.set(id, fields)
  }

  const forms: JourneyForm[] = []
  const nodeIds = new Set<string>()
  for (const value of list(graph.nodes)) {
    const node = record(value)
    const id = identifier(node.id)
    if (nodeIds.has(id)) throw new Error(`Duplicate journey node: ${id}`)
    nodeIds.add(id)
    if (node.type !== 'form') continue
    const data = record(node.data)
    const fields = definitions.get(identifier(data.component_id))
    if (!fields) throw new Error(`Missing form definition for node: ${id}`)
    forms.push({ id, name: identifier(data.name), fields })
  }

  const edges = list(graph.edges).map(value => {
    const edge = record(value)
    const source = identifier(edge.source)
    const target = identifier(edge.target)
    if (!nodeIds.has(source) || !nodeIds.has(target)) {
      throw new Error('Graph edge references an unknown node')
    }
    return { source, target }
  })

  return { name: identifier(graph.name), forms, edges }
}

export function indexIncomingEdges(edges: readonly Edge[]) {
  const incoming = new Map<string, string[]>()
  for (const { source, target } of edges) {
    const parents = incoming.get(target)
    if (parents) parents.push(source)
    else incoming.set(target, [source])
  }
  return incoming
}

export function getDependencies(
  targetId: string,
  incoming: ReadonlyMap<string, readonly string[]>,
) {
  const direct = new Set(incoming.get(targetId))
  direct.delete(targetId)
  const visited = new Set([targetId, ...direct])
  const pending = [...direct]
  const transitive = new Set<string>()

  while (pending.length > 0) {
    const current = pending.pop()!
    for (const parent of incoming.get(current) ?? []) {
      if (visited.has(parent)) continue
      visited.add(parent)
      transitive.add(parent)
      pending.push(parent)
    }
  }

  return { direct, transitive }
}
