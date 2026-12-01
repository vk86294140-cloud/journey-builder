const graphUrl = process.env.VITE_GRAPH_URL
  ?? 'http://localhost:3000/api/v1/1/actions/blueprints/bp_01jk766tckfwx84xjcxazggzyc/graph'

/**
 * The browser tests drive the real mock server rather than a stub, so an absent
 * server would otherwise surface as several unrelated timeouts. Fail once, early,
 * and say exactly what to start.
 */
export default async function globalSetup(): Promise<void> {
  let response: Response
  try {
    response = await fetch(graphUrl, { signal: AbortSignal.timeout(5000) })
  } catch (cause) {
    throw new Error(
      `The Avantos mock server is not answering at ${graphUrl}\n\n` +
      'Start it in its own terminal, then run the browser tests again:\n' +
      '  git clone https://github.com/mosaic-avantos/frontendchallengeserver.git\n' +
      '  cd frontendchallengeserver && npm start\n\n' +
      'See the "Verify" section of the README.',
      { cause },
    )
  }
  if (!response.ok) {
    throw new Error(
      `The mock server answered ${graphUrl} with HTTP ${response.status}. ` +
      'The browser tests need the graph endpoint to return 200.',
    )
  }
}
