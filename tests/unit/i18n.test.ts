import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '#shared/finance/constants'
import { categoryKey } from '#shared/finance/categories'
import { MESSAGE_FILES } from '#shared/i18n'
import { messages } from './messages'

type Tree = { [key: string]: string | Tree }

const flatten = (tree: Tree, prefix = ''): Map<string, string> =>
  new Map(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[prefix + key, value] as const]
        : [...flatten(value, `${prefix}${key}.`)],
    ),
  )
const english = flatten(messages.en)
const khmer = flatten(messages.km)
// A message with singular and plural wording repeats its placeholders.
const placeholders = (text: string) =>
  [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort()

describe('translations', () => {
  it('has the same messages in both languages', () => {
    expect([...khmer.keys()].sort()).toEqual([...english.keys()].sort())
  })

  it('keeps every placeholder', () => {
    for (const [key, text] of english) {
      expect(placeholders(khmer.get(key) ?? ''), key).toEqual(placeholders(text))
    }
  })

  it('leaves no message empty', () => {
    for (const map of [english, khmer]) {
      for (const [key, text] of map) expect(text.trim(), key).not.toBe('')
    }
  })

  it('compiles every message', () => {
    const i18n = createI18n({ legacy: false, locale: 'en', messages })
    for (const locale of ['en', 'km'] as const) {
      i18n.global.locale.value = locale
      for (const [key, text] of locale === 'en' ? english : khmer) {
        const values = Object.fromEntries(placeholders(text).map((name) => [name, 'x']))
        expect(i18n.global.t(key, values), key).not.toBe(key)
      }
    }
  })

  it('names every starter category', () => {
    for (const { name } of DEFAULT_CATEGORIES) expect(english.get(categoryKey(name))).toBe(name)
  })

  it('does not define a top-level namespace twice', async () => {
    for (const code of ['en', 'km']) {
      const keys: string[] = []
      for (const file of MESSAGE_FILES) {
        const module = await import(`../../i18n/locales/${code}/${file}.ts`)
        keys.push(...Object.keys(module.default))
      }
      expect(keys).toEqual([...new Set(keys)])
    }
  })
})
