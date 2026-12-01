import { useMemo } from 'react'
import { useJourney } from '../hooks/useJourney'
import { configureProviders, registeredProviders } from '../sources'
import { JourneyEditor } from './JourneyEditor'

export function App() {
  const { request, retry } = useJourney()
  const configuration = useMemo(() => {
    try {
      return {
        providers: configureProviders(registeredProviders, import.meta.env.VITE_PREFILL_SOURCES),
      }
    } catch (error) {
      return { error: (error as Error).message }
    }
  }, [])

  return (
    <main className="shell">
      <header className="page-header">
        <h1>Journey Builder</h1>
        <p>Configure where form fields get their prefilled values.</p>
      </header>
      {configuration.error && <p className="notice" role="alert">{configuration.error}</p>}
      {request.status === 'loading' && <p className="notice" role="status">Loading journey…</p>}
      {request.status === 'error' && (
        <div className="notice" role="alert">
          <p>{request.message}</p>
          <button className="secondary" onClick={retry}>Try again</button>
        </div>
      )}
      {request.status === 'ready' && configuration.providers && (
        <JourneyEditor journey={request.journey} providers={configuration.providers} />
      )}
    </main>
  )
}
