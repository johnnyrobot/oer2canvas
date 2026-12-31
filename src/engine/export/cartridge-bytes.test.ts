import { expect, test } from 'vitest'
import type { CompiledChapter } from '../../contracts/index'
import { compileSection } from '../compile/index'
import { fixtureContext } from '../compile/fixture-context'
import { buildCartridge } from './cartridge'

const EXPECTED = '2fd9b6f75ef819c5cfac3c616e7b178abf76f38bf4051398554b2300ccad3315'

test('cartridge entry names, order and contents stay byte-identical', async () => {
  const sections = (['page', 'page-section'] as const).map(name => {
    const { section, ctx } = fixtureContext(name)
    const compiled = compileSection(section, ctx)
    expect(compiled.error).toBeUndefined()
    return compiled
  })
  const chapter: CompiledChapter = {
    chapter: { title: 'Sample chapter', assets: [] } as unknown as CompiledChapter['chapter'],
    sections,
    queue: [],
  }

  // Hash the entries before compression so deflate differences between runtimes don't matter.
  const encoder = new TextEncoder()
  const parts = buildCartridge([chapter]).flatMap(({ name, data }) => [
    encoder.encode(name), new Uint8Array([0]), data,
  ])
  const bytes = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }

  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  expect(hex).toBe(EXPECTED)
})
