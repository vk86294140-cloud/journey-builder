import { describe, expect, it } from 'vitest'
import {
  configureProviders, loadMappings, parseMappings, registeredProviders, resolveSource,
  saveMappings, serializeMappings, sourceGroups, updateMapping,
} from '../src/sources'
import type { Mappings, SourceContext, SourceProvider } from '../src/sources'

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

describe('mapping updates', () => {
  it('sets, replaces, and clears one field without mutating other mappings', () => {
    const first = { providerId: 'direct', optionId: '1' }
    const second = { providerId: 'global', optionId: '2' }
    const empty: Mappings = new Map()
    const withFirst = updateMapping(empty, 'form-a', 'email', first)
    const withOtherForm = updateMapping(withFirst, 'form-b', 'email', second)
    const withOtherField = updateMapping(withOtherForm, 'form-a', 'name', second)
    const replaced = updateMapping(withOtherField, 'form-a', 'email', second)
    const cleared = updateMapping(replaced, 'form-a', 'email', null)
    expect(empty.size).toBe(0)
    expect(withFirst.get('form-a')?.get('email')).toBe(first)
    expect(replaced.get('form-a')?.get('email')).toBe(second)
    expect(cleared.get('form-a')?.has('email')).toBe(false)
    expect(cleared.get('form-a')?.get('name')).toBe(second)
    expect(cleared.get('form-b')?.get('email')).toBe(second)
    expect(updateMapping(cleared, 'form-a', 'name', null).has('form-a')).toBe(false)
  })
})

describe('stored mappings', () => {
  const mappings: Mappings = updateMapping(
    updateMapping(new Map(), 'form-a', 'email', { providerId: 'direct', optionId: '1' }),
    'form-b', 'name', { providerId: 'global', optionId: '2' },
  )

  it('survives a round trip through storage', () => {
    saveMappings(mappings)
    expect(loadMappings()).toEqual(mappings)
  })

  it('starts empty rather than throwing when nothing is stored', () => {
    expect(loadMappings()).toEqual(new Map())
  })

  it.each([
    ['text that is not JSON', 'not json at all'],
    ['a JSON value that is not a list', '{"form-a":{}}'],
    ['entries of the wrong shape', '[["form-a",[["email",{"providerId":7}]]]]'],
    ['a form whose fields all fail validation', '[["form-a",[["email",null]]]]'],
  ])('discards %s', (_label, raw) => {
    expect(parseMappings(raw)).toEqual(new Map())
  })

  it('keeps the valid fields of an entry and drops the rest', () => {
    const raw = serializeMappings(mappings).replace('"optionId":"2"', '"optionId":2')
    expect(parseMappings(raw)).toEqual(
      updateMapping(new Map(), 'form-a', 'email', { providerId: 'direct', optionId: '1' }))
  })

  it('treats storage that refuses to co-operate as empty instead of failing', () => {
    const broken = {
      getItem() { throw new Error('private mode') },
      setItem() { throw new Error('quota exceeded') },
    } as unknown as Storage
    expect(loadMappings(broken)).toEqual(new Map())
    expect(() => saveMappings(mappings, broken)).not.toThrow()
  })
})
