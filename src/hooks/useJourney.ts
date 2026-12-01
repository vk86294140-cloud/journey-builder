import { useCallback, useEffect, useState } from 'react'
import { loadJourney } from '../api/graphClient'
import type { Journey } from '../domain/journey'

export type JourneyRequest =
  | { status: 'loading' }
  | { status: 'ready'; journey: Journey }
  | { status: 'error'; message: string }

/** Loads the journey once, and again each time `retry` is called. */
export function useJourney() {
  const [attempt, setAttempt] = useState(0)
  const [request, setRequest] = useState<JourneyRequest>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    loadJourney(controller.signal).then(
      journey => {
        if (!controller.signal.aborted) setRequest({ status: 'ready', journey })
      },
      error => {
        if (!controller.signal.aborted) setRequest({ status: 'error', message: error.message })
      },
    )
    return () => controller.abort()
  }, [attempt])

  const retry = useCallback(() => {
    setRequest({ status: 'loading' })
    setAttempt(current => current + 1)
  }, [])

  return { request, retry }
}
