import { useMemo, useState } from 'react'
import { getDependencies } from '../domain/journey'
import type { Field, JourneyForm } from '../domain/journey'
import { resolveSource, sourceGroups } from '../sources'
import type { SourceProvider, SourceRef } from '../sources'
import { SourceDialog } from './SourceDialog'

export function PrefillEditor({ form, forms, providers, incoming, mappings, onChange }: {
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
