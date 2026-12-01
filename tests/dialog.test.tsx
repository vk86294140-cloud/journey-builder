import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SourceDialog } from '../src/components/SourceDialog'
import { indexIncomingEdges, getDependencies, parseJourney } from '../src/domain/journey'
import { registeredProviders, sourceGroups } from '../src/sources'
import { graphFixture } from './fixture'

function groupsForFormF() {
  const journey = parseJourney(graphFixture)
  const target = journey.forms.find(form => form.id === 'form-F')!
  return sourceGroups(registeredProviders, {
    target,
    forms: journey.forms,
    dependencies: getDependencies(target.id, indexIncomingEdges(journey.edges)),
  })
}

function renderDialog(overrides: Partial<Parameters<typeof SourceDialog>[0]> = {}) {
  const onApply = vi.fn()
  const onClose = vi.fn()
  render(
    <SourceDialog field={{ id: 'email', label: 'Email' }} groups={groupsForFormF()}
      onApply={onApply} onClose={onClose} {...overrides} />,
  )
  return { onApply, onClose, user: userEvent.setup() }
}

describe('the source picker', () => {
  it('offers the immediate forms as direct and the rest of the chain as transitive', () => {
    renderDialog()
    const named = (group: string) => screen.getByRole('group', { name: group })
    expect(named('Direct dependencies')).toContainElement(
      screen.getByRole('option', { name: 'Form D → Email' }))
    expect(named('Direct dependencies')).toContainElement(
      screen.getByRole('option', { name: 'Form E → Email' }))
    for (const form of ['Form A', 'Form B', 'Form C']) {
      expect(named('Transitive dependencies')).toContainElement(
        screen.getByRole('option', { name: `${form} → Email` }))
    }
    // Form A is reachable through both B and C but must be offered once.
    expect(screen.getAllByRole('option', { name: 'Form A → Email' })).toHaveLength(1)
    // A button carries no answer, so it is never a source.
    expect(screen.queryByRole('option', { name: /Button/ })).not.toBeInTheDocument()
  })

  it('narrows the list by form or field name and reports the count', async () => {
    const { user } = renderDialog()
    const filter = screen.getByRole('searchbox', { name: 'Filter sources' })

    await user.type(filter, 'Form A')
    expect(screen.getByRole('option', { name: 'Form A → Email' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Form D → Email' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('3 sources available.')

    await user.clear(filter)
    await user.type(filter, 'nothing matches this')
    expect(screen.getByRole('status')).toHaveTextContent('No sources match that filter.')
  })

  it('applies a chosen source only on submit and keeps Apply disabled until one is picked',
    async () => {
      const { onApply, user } = renderDialog()
      const apply = screen.getByRole('button', { name: 'Apply source' })
      expect(apply).toBeDisabled()

      await user.selectOptions(screen.getByRole('combobox', { name: 'Data source' }),
        screen.getByRole('option', { name: 'Form A → Email' }))
      expect(apply).toBeEnabled()
      expect(onApply).not.toHaveBeenCalled()

      await user.click(apply)
      expect(onApply).toHaveBeenCalledWith({
        providerId: 'transitive', optionId: JSON.stringify(['form-A', 'email']),
      })
    })

  it('discards the draft when Cancel is pressed', async () => {
    const { onApply, onClose, user } = renderDialog()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Data source' }),
      screen.getByRole('option', { name: 'Form A → Email' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onApply).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('tells the user when a root form has no sources at all', () => {
    renderDialog({ groups: [] })
    expect(screen.getByRole('status'))
      .toHaveTextContent('No prefill sources are available for this form.')
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })
})
