import { useEffect, useMemo, useState } from 'react'
import { getDependencies, indexIncomingEdges, loadJourney } from './journey'
import type { Field, Journey, JourneyForm } from './journey'
import { SourceDialog } from './SourceDialog'
import {
  configureProviders, registeredProviders, resolveSource, sourceGroups, updateMapping,
} from './sources'
import type { Mappings, SourceProvider, SourceRef } from './sources'

type JourneyRequest =
  | { status: 'loading' }
  | { status: 'ready'; journey: Journey }
  | { status: 'error'; message: string }

export function App() {
  const [attempt, setAttempt] = useState(0)
  const [request, setRequest] = useState<JourneyRequest>({ status: 'loading' })
  const configuration = useMemo(() => {
    try {
      return { providers: configureProviders(registeredProviders, import.meta.env.VITE_PREFILL_SOURCES) }
    } catch (error) {
      return { error: (error as Error).message }
    }
  }, [])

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
          <button className="secondary" onClick={() => {
            setRequest({ status: 'loading' })
            setAttempt(current => current + 1)
          }}>Try again</button>
        </div>
      )}
      {request.status === 'ready' && configuration.providers && (
        <JourneyEditor journey={request.journey} providers={configuration.providers} />
      )}
    </main>
  )
}

function JourneyEditor({ journey, providers }: {
  journey: Journey
  providers: readonly SourceProvider[]
}) {
  const forms = useMemo(() => [...journey.forms].sort((first, second) =>
    first.name.localeCompare(second.name)), [journey.forms])
  const [formId, setFormId] = useState(forms[0]?.id)
  const [mappings, setMappings] = useState<Mappings>(() => new Map())
  const incoming = useMemo(() => indexIncomingEdges(journey.edges), [journey.edges])
  const currentForm = forms.find(form => form.id === formId)

  return (
    <>
      <h2 className="journey-name">{journey.name}</h2>
      {currentForm ? (
        <div className="workspace">
          <nav className="panel forms-panel" aria-label="Journey forms">
            <h3>Forms <span className="count">{forms.length}</span></h3>
            <ul>
              {forms.map(form => (
                <li key={form.id}>
                  <button type="button" aria-current={form.id === formId ? 'true' : undefined}
                    onClick={() => setFormId(form.id)}>
                    {form.name}<span aria-hidden="true">›</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <PrefillEditor key={currentForm.id} form={currentForm} forms={forms}
            providers={providers} incoming={incoming} mappings={mappings.get(currentForm.id)}
            onChange={(fieldId, source) =>
              setMappings(current => updateMapping(current, currentForm.id, fieldId, source))} />
        </div>
      ) : <p className="notice">This journey has no forms.</p>}
    </>
  )
}

function PrefillEditor({ form, forms, providers, incoming, mappings, onChange }: {
  form: JourneyForm
  forms: readonly JourneyForm[]
  providers: readonly SourceProvider[]
  incoming: ReadonlyMap<string, readonly string[]>
  mappings: ReadonlyMap<string, SourceRef> | undefined
  onChange: (fieldId: string, source: SourceRef | null) => void
}) {
  const [editing, setEditing] = useState<Field | null>(null)
  const groups = useMemo(() => sourceGroups(providers, {
    target: form,
    forms,
    dependencies: getDependencies(form.id, incoming),
  }), [providers, form, forms, incoming])

  return (
    <section className="panel editor" aria-labelledby="prefill-title">
      <header className="editor-header">
        <h3 id="prefill-title">{form.name} prefill</h3>
        <p>Choose a source for any field you want to prefill.</p>
      </header>
      {form.fields.length === 0 && <p className="empty">This form has no fields to prefill.</p>}
      {form.fields.length > 0 && (
        <ul className="field-list">
          {form.fields.map(field => {
            const ref = mappings?.get(field.id)
            const source = ref && resolveSource(groups, ref)
            const action = ref ? 'Change source' : 'Choose source'
            return (
              <li className="field-row" key={field.id}>
                <div className="field-info">
                  <strong>{field.label}</strong>
                  <div className={source ? 'source-value' : 'muted'}>
                    {source ? `${source.origin} → ${source.field}` :
                      ref ? 'Source unavailable' : 'No prefill source'}
                  </div>
                </div>
                <div className="field-actions">
                  <button className="secondary" type="button"
                    aria-label={`${action} for ${field.label}`}
                    onClick={() => setEditing(field)}>{action}</button>
                  {ref && <button className="clear" type="button"
                    aria-label={`Clear source for ${field.label}`} onClick={event => {
                      const chooseButton = event.currentTarget.previousElementSibling
                      if (chooseButton instanceof HTMLButtonElement) chooseButton.focus()
                      onChange(field.id, null)
                    }}>×</button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <SourceDialog field={editing} groups={groups} current={mappings?.get(editing.id)}
          onClose={() => setEditing(null)} onApply={source => onChange(editing.id, source)} />
      )}
    </section>
  )
}
