import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/components/App'
import { graphFixture, stubGraphResponse } from './fixture'

const user = () => userEvent.setup()

async function openForm(name: string) {
  const nav = await screen.findByRole('navigation', { name: 'Journey forms' })
  await user().click(within(nav).getByRole('button', { name }))
  await screen.findByRole('heading', { name: `${name} prefill` })
}

async function chooseSource(field: string, option: string) {
  await user().click(screen.getByRole('button', { name: `Choose source for ${field}` }))
  await user().selectOptions(screen.getByRole('combobox', { name: 'Data source' }),
    screen.getByRole('option', { name: option }))
  await user().click(screen.getByRole('button', { name: 'Apply source' }))
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn(stubGraphResponse())))
afterEach(() => vi.unstubAllGlobals())

describe('the prefill editor', () => {
  it('lists every form from the graph once it loads', async () => {
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Journey forms' })
    expect(within(nav).getAllByRole('button').map(button => button.textContent))
      .toEqual(['Form A›', 'Form B›', 'Form C›', 'Form D›', 'Form E›', 'Form F›'])
  })

  it('keeps a mapping on the node that was edited, not on every node sharing the definition',
    async () => {
      render(<App />)
      await openForm('Form F')
      await chooseSource('Email', 'Form A → Email')
      expect(screen.getByText('Form A → Email', { exact: true })).toBeInTheDocument()

      // Form D uses the same field definition, so it must still be unconfigured.
      await openForm('Form D')
      expect(screen.queryByText('Form A → Email', { exact: true })).not.toBeInTheDocument()
      expect(screen.getAllByText('No prefill source').length).toBeGreaterThan(0)

      await openForm('Form F')
      expect(screen.getByText('Form A → Email', { exact: true })).toBeInTheDocument()
    })

  it('clears only the field whose cross was pressed', async () => {
    render(<App />)
    await openForm('Form F')
    await chooseSource('Email', 'Form A → Email')
    await chooseSource('Name', 'Form D → Name')

    await user().click(screen.getByRole('button', { name: 'Clear source for Email' }))
    expect(screen.queryByText('Form A → Email', { exact: true })).not.toBeInTheDocument()
    expect(screen.getByText('Form D → Name', { exact: true })).toBeInTheDocument()
    // Focus returns to the field that was cleared, not to the top of the page.
    expect(screen.getByRole('button', { name: 'Choose source for Email' })).toHaveFocus()
  })

  it('restores mappings saved in the browser after a reload', async () => {
    const first = render(<App />)
    await openForm('Form F')
    await chooseSource('Email', 'Form A → Email')
    first.unmount()

    render(<App />)
    await openForm('Form F')
    expect(screen.getByText('Form A → Email', { exact: true })).toBeInTheDocument()
  })

  it('surfaces a load failure and recovers when the user retries', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(stubGraphResponse()))

    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the journey API')

    await user().click(screen.getByRole('button', { name: 'Try again' }))
    await openForm('Form B')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('reports a graph it cannot understand instead of rendering an empty editor', async () => {
    vi.stubGlobal('fetch', vi.fn(stubGraphResponse({ nodes: 'not a list' })))
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid graph data')
  })
})
