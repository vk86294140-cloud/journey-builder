import { useEffect, useMemo, useState } from 'react'
import { getDependencies, indexIncomingEdges } from '../domain/journey'
import type { Journey } from '../domain/journey'
import { loadMappings, saveMappings, updateMapping } from '../mappings/store'
import type { Mappings } from '../mappings/store'
import { sourceGroups } from '../sources'
import type { SourceProvider } from '../sources'
import { PrefillEditor } from './PrefillEditor'

export function JourneyEditor({ journey, providers }: {
  journey: Journey
  providers: readonly SourceProvider[]
}) {
  const forms = useMemo(() => [...journey.forms].sort((first, second) =>
    first.name.localeCompare(second.name)), [journey.forms])
  const [formId, setFormId] = useState(forms[0]?.id)
  const [mappings, setMappings] = useState<Mappings>(loadMappings)
  const incoming = useMemo(() => indexIncomingEdges(journey.edges), [journey.edges])
  const currentForm = forms.find(form => form.id === formId)

  // The container resolves which sources exist; the editor below only renders them.
  const groups = useMemo(() => currentForm
    ? sourceGroups(providers, {
      target: currentForm,
      forms,
      dependencies: getDependencies(currentForm.id, incoming),
    })
    : [], [currentForm, forms, providers, incoming])

  useEffect(() => {
    saveMappings(mappings)
  }, [mappings])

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
          <PrefillEditor key={currentForm.id} form={currentForm} groups={groups}
            mappings={mappings.get(currentForm.id)}
            onChange={(fieldId, source) =>
              setMappings(current => updateMapping(current, currentForm.id, fieldId, source))} />
        </div>
      ) : <p className="notice">This journey has no forms.</p>}
    </>
  )
}
