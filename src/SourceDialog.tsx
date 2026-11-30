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
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(current ? JSON.stringify(current) : '')
  const search = query.trim().toLowerCase().replace(/\s+/g, ' ')
  const hasSources = groups.some(group => group.options.length > 0)
  const visibleGroups = groups.map(group => ({
    ...group,
    options: group.options.filter(option => {
      const text = `${option.origin} ${option.field}`.toLowerCase()
      return text.includes(search)
    }),
  })).filter(group => group.options.length > 0)
  const choices = new Map(visibleGroups.flatMap(group => group.options.map(option => {
    const ref = { providerId: group.id, optionId: option.id }
    return [JSON.stringify(ref), ref] as const
  })))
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
        {hasSources ? (
          <>
            <label htmlFor="source-search">Search sources</label>
            <input id="source-search" type="search" value={query} autoFocus
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') event.preventDefault()
              }} />
            <label htmlFor="source-select">Data source</label>
            <select id="source-select" value={choice ? selected : ''}
              onChange={event => setSelected(event.target.value)} disabled={visibleGroups.length === 0}>
              <option value="">Select a source field</option>
              {visibleGroups.map(group => (
                <optgroup label={group.label} key={group.id}>
                  {group.options.map(option => {
                    const value = JSON.stringify({ providerId: group.id, optionId: option.id })
                    return <option key={option.id} value={value}>{option.origin} → {option.field}</option>
                  })}
                </optgroup>
              ))}
            </select>
            {visibleGroups.length === 0 && <p className="search-empty" role="status">No sources match your search.</p>}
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
