import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import { toWorkspace } from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'
import { monthRange } from '#shared/finance/dates'
import { buildInsights } from '#shared/finance/insights'
import type { Language, Translate } from '#shared/i18n'
import { messages } from './messages'

const translator = (language: Language): Translate => {
  const i18n = createI18n({ legacy: false, locale: language, messages })
  return (key, values) =>
    typeof values?.count === 'number'
      ? i18n.global.t(key, values, values.count)
      : i18n.global.t(key, values ?? {})
}

const today = '2026-03-27'
const state = createDemoState(today)
const insights = (language: Language) =>
  buildInsights(toWorkspace(state), state.transactions, monthRange('2026-03'), today, {
    t: translator(language),
    language,
  })

describe('dashboard insights', () => {
  it('reads as sentences in both languages, about the same findings', () => {
    const english = insights('en')
    const khmer = insights('km')
    expect(english.length).toBeGreaterThan(0)
    expect(khmer.map((i) => i.id)).toEqual(english.map((i) => i.id))
    for (const item of [...english, ...khmer]) {
      // No message key or unfilled placeholder may reach the screen.
      expect(`${item.title} ${item.detail}`).not.toMatch(/insight\.|\{\w+\}/)
    }
    for (const item of khmer) expect(item.title).toMatch(/[ក-៿]/)
  })
})
