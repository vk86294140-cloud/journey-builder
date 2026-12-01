import { describe, expect, it } from 'vitest'
import {
  loadMappings, parseMappings, saveMappings, serializeMappings, updateMapping,
} from '../src/mappings/store'
import type { Mappings } from '../src/mappings/store'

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
