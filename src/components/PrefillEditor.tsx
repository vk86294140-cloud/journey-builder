import { useRef, useState } from 'react'
import type { Field, JourneyForm } from '../domain/journey'
import { resolveSource } from '../sources'
import type { SourceGroup, SourceRef } from '../sources'
import { SourceDialog } from './SourceDialog'

export function PrefillEditor({ form, groups, mappings, onChange }: {
  form: JourneyForm
  groups: readonly SourceGroup[]
  mappings: ReadonlyMap<string, SourceRef> | undefined
  onChange: (fieldId: string, source: SourceRef | null) => void
}) {
  const [editing, setEditing] = useState<Field | null>(null)
  // Clearing a mapping removes the × button, so focus has to land somewhere
  // deliberate. Each row registers its own trigger rather than being found by
  // walking the DOM, which would break if the row markup were reordered.
  const triggers = useRef(new Map<string, HTMLButtonElement>())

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
                    ref={node => {
                      if (node) triggers.current.set(field.id, node)
                      else triggers.current.delete(field.id)
                    }}
                    aria-label={`${action} for ${field.label}`}
                    onClick={() => setEditing(field)}>{action}</button>
                  {ref && <button className="clear" type="button"
                    aria-label={`Clear source for ${field.label}`} onClick={() => {
                      triggers.current.get(field.id)?.focus()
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
