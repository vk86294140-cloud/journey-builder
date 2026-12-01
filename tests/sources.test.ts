import { describe, expect, it } from 'vitest'
import { configureProviders, registeredProviders, resolveSource, sourceGroups } from '../src/sources'
import type { SourceContext, SourceProvider } from '../src/sources'

const forms = ['a', 'b', 'c', 'd'].map(id => ({
  id, name: `Form ${id}`, fields: [{ id: 'email', label: 'Email' }],
}))
const context: SourceContext = {
  target: forms[3],
  forms,
  dependencies: { direct: new Set(['b', 'c']), transitive: new Set(['a']) },
}

describe('source configuration', () => {
  it('preserves form identity when different sources have the same field key', () => {
    const [direct, transitive, global] = sourceGroups(registeredProviders, context)
    expect(direct.options.map(option => option.origin)).toEqual(['Form b', 'Form c'])
    expect(new Set(direct.options.map(option => option.id)).size).toBe(2)
    expect(transitive.options.map(option => option.origin)).toEqual(['Form a'])
    expect(global.options.length).toBeGreaterThan(0)
  })

  const allIds = ['direct', 'transitive', 'global']
  const combinations = allIds.reduce<string[][]>((sets, id) =>
    [...sets, ...sets.map(set => [...set, id])], [[]])
  it.each(combinations.map(ids => ({ ids })))('supports enabled sources $ids', ({ ids }) => {
    const providers = configureProviders(registeredProviders, ids.join(','))
    expect(sourceGroups(providers, context).map(group => group.id)).toEqual(ids)
  })

  it('preserves configured order and ignores repeated IDs and whitespace', () => {
    const providers = configureProviders(registeredProviders, ' global, direct, global ')
    expect(providers.map(provider => provider.id)).toEqual(['global', 'direct'])
  })

  it('fails visibly for an unknown source ID', () => {
    expect(() => configureProviders(registeredProviders, 'typo')).toThrow(/unknown prefill source/i)
  })

  it('can resolve choices supplied by a fourth provider through the same contract', () => {
    const extra: SourceProvider = {
      id: 'customer',
      label: 'Customer profile',
      getOptions: () => [{ id: 'legal-name', origin: 'Customer', field: 'Legal name' }],
    }
    const providers = configureProviders([...registeredProviders, extra], 'global,customer')
    expect(resolveSource(sourceGroups(providers, context), {
      providerId: 'customer', optionId: 'legal-name',
    })).toEqual({ id: 'legal-name', origin: 'Customer', field: 'Legal name' })
  })
})
