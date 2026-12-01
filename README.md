# Journey Builder

[![CI](https://github.com/vk86294140-cloud/journey-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/vk86294140-cloud/journey-builder/actions/workflows/ci.yml)

A React and TypeScript editor for configuring the source of a form field's prefilled value. Select a form, choose a source field, and apply, change, or clear the mapping.

Written from scratch rather than from the supplied starter project. The differences between the two, and the reasons for them, are set out under [Relationship to the provided starter](#relationship-to-the-provided-starter).

## Run locally

Use Git, Node.js 22.15+ on the Node 22 release line or Node.js 24+, and npm. The floor is 22.15 because jsdom reaches zstd decompression in Node’s `zlib`, which earlier 22.x releases do not expose; CI runs that exact version to keep the claim honest. Ports 3000 and 5173 are used by default.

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

3. Open [http://localhost:5173](http://localhost:5173). Select **Form F**, choose a source for **Email**, and look for **Form D** and **Form E** under Direct dependencies and **Form A**, **Form B**, and **Form C** under Transitive dependencies. Choose **Form A → Email**, apply it, then use **×** to clear it. To leave a previous mapping intact, choose **Cancel** or press Escape. The filter box narrows the list by form or group name.

The default request is `GET /api/v1/1/actions/blueprints/bp_01jk766tckfwx84xjcxazggzyc/graph` on port 3000. The adapter joins each journey form node to the field schema referenced by its component ID. Mappings are stored by journey node and field, so nodes sharing the same definition can be configured independently. Mappings persist in `localStorage` under `journey-builder.mappings` and survive a refresh.

## Change the enabled sources

Copy `.env.example` to `.env.local` and set the desired values. Vite reads the file at startup or build time. Restart the dev server or rebuild after a change.

```dotenv
VITE_PREFILL_SOURCES=global,transitive
```

When the variable is unset, all registered providers are enabled in registration order. Any comma-separated subset works, and the order sets how groups appear. Use a blank value to turn all providers off. An unrecognized ID produces a visible configuration error. Set `VITE_GRAPH_URL` only when you need a different full endpoint URL.

### Add a source provider

In `src/sources/index.ts`, add an entry to `registeredProviders` with a unique `id`, a display `label`, and a `getOptions(context)` function. The context includes the target form, available forms, and computed dependencies. Return choices with stable IDs unique within the provider.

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

## Project structure

```
src/api/         transport only: builds the request and hands the body to the domain
src/domain/      pure functions: validate the payload, walk the graph, no React
src/sources/     the extension point: the provider registry and its contract
src/mappings/    where a configured mapping is kept, and read back safely
src/hooks/       useJourney, which owns the loading, error and ready states
src/components/  App shell, form list, field list, and the source picker
tests/           unit, component, and shared fixtures
e2e/             Playwright, against the running mock server
```

Nothing in `src/domain` imports React, so the traversal and parsing rules are testable without rendering. `JourneyEditor` is the only container: it owns the selected form and the mappings, and resolves which sources exist. `PrefillEditor` and `SourceDialog` take ready-made groups, a value and a callback, import types only, and hold no knowledge of providers or graph edges, which is why the dialog can be rendered on its own in a test with hand-built groups.

## Design and behavior

| Step | Code | Reason |
| --- | --- | --- |
| Fetch and normalize | `src/api/graphClient.ts`, `src/domain/journey.ts` | Validates the portion of the response the editor uses. Form nodes own the identity and definitions supply fields. Button controls carry no answer, so they are excluded. |
| Find dependencies | `src/domain/journey.ts` | Indexes incoming edges and walks upstream with a visited set. A source reached on multiple paths appears once. When reachable both directly and indirectly, it appears under Direct dependencies. |
| Generate choices | `src/sources/index.ts` | Providers produce one shared option shape. The picker renders the configured providers without knowing how each group was produced. |
| Edit mappings | `src/components/PrefillEditor.tsx`, `src/components/SourceDialog.tsx` | A draft choice only becomes a mapping when applied. Clear changes one field. The native dialog provides modal focus behavior and supports Escape. |
| Persist mappings | `src/mappings/store.ts` | `loadMappings` and `saveMappings` wrap browser storage and validate what they read back. The registry does not import this module, so replacing the pair with an API call is the only change needed to persist server side. |

Global choices are sample references. The editor configures where downstream values should come from. The supplied graph fixture has empty input mappings.

## Relationship to the provided starter

The starter was read after this implementation was written. Where the two differ, the reasoning is below.

| Topic | This repository | The starter |
| --- | --- | --- |
| Graph source | Reads `edges`, and rejects an edge naming an unknown node | Reads `data.prerequisites` |
| Response handling | Validates every field it consumes and reports unusable payloads | Casts the response with `as BlueprintGraph` |
| Load failure | `role="alert"` plus a Try again control that refetches | Renders the error message |
| Picker | Native `<dialog>`, so focus is trapped, Escape closes, and focus returns to the field | `div` with `role="dialog"`; no focus trap and no Escape handling |
| Committing a choice | Draft until Apply, so Cancel and Escape leave an existing mapping untouched | Applies on click |
| Stored mapping | Provider ID and option ID; the label is resolved at render time | Caches the display label alongside the IDs |
| Enabled sources | `VITE_PREFILL_SOURCES` selects and orders providers with no code change | Requires editing `providers/index.ts` |
| Grouping | By relationship: Direct, Transitive, Global | By form, with a direct or transitive badge |
| Tests | 40 unit and component tests plus 8 Playwright tests against the running mock server | Unit and component tests |

Two of these are genuine trade-offs rather than improvements. The starter groups by form, which is closer to the screenshot in the brief; grouping by relationship is what makes each relationship independently switchable through configuration, which is what the brief asks for in the sentence about combining data sources. The starter also caches the display label, which costs one lookup but leaves the label stale if the graph changes; resolving at render time shows **Source unavailable** instead.

## Verify

The unit and component suite needs nothing beyond this repository:

```sh
npm ci
npm test
npm run typecheck
npm run build
```

The browser tests additionally need a one-time Chromium download and the mock server running on port 3000:

```sh
npx playwright install chromium
npm run test:e2e
```

Playwright builds the project, serves the production bundle on port 4173, and checks the mock server before starting, so a server that is not running produces one explanatory error instead of a series of timeouts. Run with the default application configuration for the full suite.

Every push runs the same checks on GitHub Actions. The browser job clones the mock server at the pinned commit and runs Playwright against it, so the badge above reflects the real suite rather than unit tests alone.

- **Vitest** covers API parsing, shared form definitions, dependency traversal, duplicate and cyclic paths, every combination of the built-in sources, a fourth provider, independent mapping updates, and rejection of corrupt stored mappings.
- **Component tests** render the picker and the editor with Testing Library. They assert the grouping for Form F, that Form A appears once, that the filter narrows the list, that Apply commits and Cancel discards, that two nodes sharing a definition keep separate mappings, that clearing one field leaves the other alone and returns focus, and that a reload restores saved mappings.
- **Playwright** checks the live mock response and the complete mapping flow, plus keyboard dismissal, focus restoration, error recovery, malformed responses, empty journeys, and narrow layouts. API fault tests substitute only the response needed for the scenario.

## Known limitations

- The picker is a grouped `<select>` with a filter rather than the two-pane searchable list in the brief. The brief notes the UI need not be pretty, and this keeps native keyboard and screen reader behavior for free.
- Nothing prevents mapping an array field onto a string field. `avantos_type` is available on the schema and would be the place to gate compatible sources.
- Mappings are held per browser. The supplied mock exposes a graph read endpoint only, so there is no write API to target; `saveMappings` marks where one would go.
- There is no linter. Type checking runs through `npm run typecheck` and again inside `npm run build`.

The decisions recorded above are the ones to review, reproduce, and extend in a walkthrough.
