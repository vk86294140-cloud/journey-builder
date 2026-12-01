import { describe, expect, it } from 'vitest'
import { getDependencies, indexIncomingEdges, parseJourney } from '../src/domain/journey'

const graph = {
  name: 'Example journey',
  nodes: [
    { id: 'a', type: 'form', data: { name: 'Form A', component_id: 'shared' } },
    { id: 'b', type: 'form', data: { name: 'Form B', component_id: 'shared' } },
    { id: 'branch', type: 'branch' },
  ],
  forms: [{
    id: 'shared',
    field_schema: {
      properties: {
        email: { title: 'Email' },
        dynamic_object: {},
        button: { avantos_type: 'button', title: 'Button' },
      },
    },
  }],
  edges: [{ source: 'a', target: 'branch' }, { source: 'branch', target: 'b' }],
}

describe('the API adapter', () => {
  it('joins shared definitions to distinct nodes and exposes fields that carry answers', () => {
    const journey = parseJourney(graph)
    expect(journey.forms).toEqual(
      ['a', 'b'].map(id => ({
        id,
        name: `Form ${id.toUpperCase()}`,
        fields: [{ id: 'email', label: 'Email' }, { id: 'dynamic_object', label: 'Dynamic object' }],
      })),
    )
    const dependencies = getDependencies('b', indexIncomingEdges(journey.edges))
    expect(dependencies.transitive).toEqual(new Set(['a']))
  })

  it('accepts an empty journey', () => {
    expect(parseJourney({ name: 'Empty', nodes: [], edges: [], forms: [] }).forms).toEqual([])
  })

  it('rejects a form that points at a missing definition', () => {
    expect(() => parseJourney({ ...graph, forms: [] })).toThrow(/missing form definition/i)
  })

  it('rejects an edge that points outside the graph', () => {
    expect(() => parseJourney({ ...graph, edges: [{ source: 'a', target: 'absent' }] }))
      .toThrow(/unknown node/i)
  })

  it('rejects duplicate node identities', () => {
    expect(() => parseJourney({ ...graph, nodes: [...graph.nodes, graph.nodes[0]] }))
      .toThrow(/duplicate journey node/i)
  })
})

describe('dependency traversal', () => {
  const incoming = indexIncomingEdges([
    { source: 'a', target: 'b' }, { source: 'a', target: 'c' },
    { source: 'b', target: 'd' }, { source: 'c', target: 'd' },
    { source: 'd', target: 'later' }, { source: 'unrelated', target: 'later' },
  ])

  it('deduplicates a shared ancestor and excludes descendants and unrelated nodes', () => {
    expect(getDependencies('d', incoming)).toEqual({
      direct: new Set(['b', 'c']), transitive: new Set(['a']),
    })
  })

  it('returns two empty groups for a root form', () => {
    expect(getDependencies('a', incoming)).toEqual({
      direct: new Set(), transitive: new Set(),
    })
  })

  it('gives the direct group precedence and terminates if data contains a cycle', () => {
    const edges = indexIncomingEdges([
      { source: 'a', target: 'b' }, { source: 'a', target: 'c' },
      { source: 'b', target: 'c' }, { source: 'c', target: 'a' },
    ])
    expect(getDependencies('c', edges)).toEqual({
      direct: new Set(['a', 'b']), transitive: new Set(),
    })
  })
})
