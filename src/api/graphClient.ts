import { parseJourney } from '../domain/journey'
import type { Journey } from '../domain/journey'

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
