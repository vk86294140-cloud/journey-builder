import { useEffect, useRef, useState } from 'react'
import type { Field } from '../domain/journey'
import type { SourceGroup, SourceRef } from '../sources'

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

  const hasAnySource = groups.some(group => group.options.length > 0)
  const needle = query.trim().toLowerCase()
  // Matching the group label too lets "transitive" or "global" narrow by category.
  const visible = groups
    .map(group => ({
      ...group,
      options: needle
        ? group.options.filter(option =>
          `${option.origin} ${option.field}`.toLowerCase().includes(needle) ||
            group.label.toLowerCase().includes(needle))
        : group.options,
    }))
    .filter(group => group.options.length > 0)

  // Built from the visible options only, so a choice filtered out of view cannot
  // be applied invisibly: the select falls back to its placeholder instead.
  const choices = new Map(visible.flatMap(group => group.options.map(option => {
    const reference = { providerId: group.id, optionId: option.id }
    return [JSON.stringify(reference), reference] as const
  })))
  const choice = choices.get(selected)
  const matches = visible.reduce((total, group) => total + group.options.length, 0)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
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
        {hasAnySource ? (
          <>
            <label htmlFor="source-filter">Filter sources</label>
            <input id="source-filter" type="search" value={query} placeholder="Form or field name" autoFocus
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') event.preventDefault()
              }} />
            <label htmlFor="source-select">Data source</label>
            <select id="source-select" value={choice ? selected : ''}
              onChange={event => setSelected(event.target.value)} disabled={matches === 0}>
              <option value="">Select a source field</option>
              {visible.map(group => (
                <optgroup label={group.label} key={group.id}>
                  {group.options.map(option => {
                    const value = JSON.stringify({ providerId: group.id, optionId: option.id })
                    return <option key={option.id} value={value}>{option.origin} → {option.field}</option>
                  })}
                </optgroup>
              ))}
            </select>
            <p className="match-count" role="status">
              {matches === 0 ? 'No sources match that filter.'
                : `${matches} source${matches === 1 ? '' : 's'} available.`}
            </p>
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
