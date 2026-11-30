# Journey Builder

A React and TypeScript editor for configuring the source of a form field's prefilled value. Select a form, choose a source field, and apply, change, or clear the mapping.

## Run locally

Use Git, Node.js 22.12+ on the Node 22 release line or Node.js 24+, and npm. Ports 3000 and 5173 are used by default.

1. Clone the official mock server into a directory beside this repository. Run it in its own terminal.

   ```sh
   git clone https://github.com/mosaic-avantos/frontendchallengeserver.git
   cd frontendchallengeserver
   git checkout fdfbb9c78eb8ac518f952be183a3718098005265
   npm start
   ```

2. From the Journey Builder repository root in a second terminal:

   ```sh
   npm ci
   npm run dev
   ```

3. Open [http://localhost:5173](http://localhost:5173). Select **Form F**, choose a source for **Email**, and look for **Form D** and **Form E** under Direct dependencies and **Form A**, **Form B**, and **Form C** under Transitive dependencies. Search for `form a email`, choose **Form A → Email**, apply it, then use **×** to clear it. To leave a previous mapping intact, choose **Cancel** or press Escape.

The default request is `GET /api/v1/1/actions/blueprints/bp_01jk766tckfwx84xjcxazggzyc/graph` on port 3000. The adapter joins each journey form node to the field schema referenced by its component ID. Mappings are stored by journey node and field, so nodes sharing the same definition can be configured independently. A refresh resets edits. The supplied mock exposes a graph read endpoint, and the editor stores source references in memory.

## Change the enabled sources

Copy `.env.example` to `.env.local` and set the desired values. Vite reads the file at startup or build time. Restart the dev server or rebuild after a change.

```dotenv
VITE_PREFILL_SOURCES=global,transitive
```

When the variable is unset, all registered providers are enabled in registration order. Any comma-separated subset works, and the order sets how groups appear. Use a blank value to turn all providers off. An unrecognized ID produces a visible configuration error. Set `VITE_GRAPH_URL` only when you need a different full endpoint URL.

### Add a source provider

In `src/sources.ts`, add an entry to `registeredProviders` with a unique `id`, a display `label`, and a `getOptions(context)` function. The context includes the target form, available forms, and computed dependencies. Return choices with stable IDs unique within the provider.

```ts
{
  id: 'customer',
  label: 'Customer profile',
  getOptions: () => [
    { id: 'legal-name', origin: 'Customer profile', field: 'Legal name' },
  ],
}
```

When using an explicit source list, include `customer` and restart or rebuild. The picker groups these choices automatically. Mappings store the provider ID and option ID, so option IDs from separate providers can coincide. A test exercises a fourth provider through the same contract.

## Design and behavior

| Step | Code | Reason |
| --- | --- | --- |
| Fetch and normalize | `src/journey.ts` | Validates the portion of the response the editor uses. Form nodes own the identity and definitions supply fields. Button controls carry no answer, so they are excluded. |
| Find dependencies | `src/journey.ts` | Indexes incoming edges and walks upstream with a visited set. A source reached on multiple paths appears once. When reachable both directly and indirectly, it appears under Direct dependencies. |
| Generate choices | `src/sources.ts` | Providers produce one shared option shape. The picker renders the configured providers without knowing how each group was produced. |
| Edit mappings | `src/App.tsx`, `src/SourceDialog.tsx` | A draft choice only becomes a mapping when applied. Clear changes one field. Switching forms keeps edits for the current session. The native dialog provides modal focus behavior and supports Escape. |

Global choices are sample references. The editor configures where downstream values should come from. The supplied graph fixture has empty input mappings.

## Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Keep the official mock server running on port 3000 for browser tests. Playwright starts a preview of the production build on port 4173. Run with the default application configuration for the full suite.

- **Vitest** checks API parsing, shared form definitions, dependency traversal, duplicate paths, every combination of built-in sources, a fourth provider, and independent mapping updates.
- **Playwright** checks the live mock response and the complete mapping flow. It also checks source search, keyboard dismissal, focus restoration, error recovery, malformed responses, empty journeys, and narrow layouts. API fault tests substitute only the response needed for the scenario.

This project was built independently. A later review of the optional Avantos starter confirmed the mock API behavior and inspired the source search.
