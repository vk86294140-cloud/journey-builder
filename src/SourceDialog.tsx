import { useEffect, useRef, useState } from 'react'
import type { Field } from './journey'
import type { SourceGroup, SourceRef } from './sources'

export function SourceDialog({ field, groups, current, onApply, onClose }: {
  field: Field
  groups: readonly SourceGroup[]
  current?: SourceRef
  onApply: (source: SourceRef) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const available = groups.filter(group => group.options.length > 0)
  const choices = new Map(available.flatMap(group => group.options.map(option => {
    const ref = { providerId: group.id, optionId: option.id }
    return [JSON.stringify(ref), ref] as const
  })))
  const [selected, setSelected] = useState(current ? JSON.stringify(current) : '')
  const choice = choices.get(selected)

  useEffect(() => {
    const dialog = dialogRef.current!
    const trigger = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby="source-title" onCancel={event => {
      event.preventDefault()
      onClose()
    }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (!choice) return
        onApply(choice)
        onClose()
      }}>
        <h2 id="source-title">Prefill {field.label}</h2>
        {available.length > 0 ? (
          <>
            <label htmlFor="source-select">Data source</label>
            <select id="source-select" value={choice ? selected : ''}
              onChange={event => setSelected(event.target.value)} autoFocus>
              <option value="">Select a source field</option>
              {available.map(group => (
                <optgroup label={group.label} key={group.id}>
                  {group.options.map(option => {
                    const value = JSON.stringify({ providerId: group.id, optionId: option.id })
                    return <option key={option.id} value={value}>{option.origin} → {option.field}</option>
                  })}
                </optgroup>
              ))}
            </select>
          </>
        ) : <p role="status">No prefill sources are available for this form.</p>}
        <div className="dialog-actions">
          <button className="secondary" type="button" onClick={onClose}>Cancel</button>
          <button className="primary" type="submit" disabled={!choice}>Apply source</button>
        </div>
      </form>
    </dialog>
  )
}
