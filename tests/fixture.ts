/**
 * Mirrors the shape of the official mock graph: six form nodes sharing a single
 * field definition, with Form A reachable from Form F down two separate paths.
 *
 *   A -> B -> D -\
 *                 >-> F
 *   A -> C -> E -/
 */
export const graphFixture = {
  name: 'Example journey',
  forms: [{
    id: 'shared',
    field_schema: {
      properties: {
        email: { avantos_type: 'short-text', title: 'Email' },
        name: { avantos_type: 'short-text', title: 'Name' },
        dynamic_object: { avantos_type: 'object-enum' },
        button: { avantos_type: 'button', title: 'Button' },
      },
    },
  }],
  nodes: ['A', 'B', 'C', 'D', 'E', 'F'].map(letter => ({
    id: `form-${letter}`,
    type: 'form',
    data: { name: `Form ${letter}`, component_id: 'shared' },
  })),
  edges: [
    { source: 'form-A', target: 'form-B' },
    { source: 'form-A', target: 'form-C' },
    { source: 'form-B', target: 'form-D' },
    { source: 'form-C', target: 'form-E' },
    { source: 'form-D', target: 'form-F' },
    { source: 'form-E', target: 'form-F' },
  ],
}

export function stubGraphResponse(payload: unknown = graphFixture) {
  return async () =>
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
}
