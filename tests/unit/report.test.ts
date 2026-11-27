import { readFileSync } from 'node:fs'
import Big from 'big.js'
import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import { toWorkspace } from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'
import { withBalances } from '#shared/finance/ledger'
import { buildReport, reportLedgerStart } from '#shared/finance/report'
import { loadFontSet, shapeLine, toRuns, wrapText } from '#shared/pdf/fonts'
import { renderReportPdf } from '#shared/pdf/report'
import { buildReportDocument } from '#shared/report/document'
import type { Language, Translate } from '#shared/i18n'
import type { Transaction, Workspace } from '#shared/types/domain'
import { messages } from './messages'
import { account, category, id, march, transaction } from './fixtures'

const translator = (language: Language): Translate => {
  const i18n = createI18n({ legacy: false, locale: language, messages })
  return (key, values) => i18n.global.t(key, values ?? {})
}

const ledger: Transaction[] = [
  transaction({ type: 'income', categoryId: id(11), amount: '500', date: '2026-02-10' }),
  transaction({ amount: '50', date: '2026-02-20' }),
  transaction({ type: 'income', categoryId: id(11), amount: '800', date: '2026-03-01' }),
  transaction({ amount: '120.10', date: '2026-03-05' }),
  transaction({ amount: '0.20', date: '2026-03-31' }),
  transaction({
    type: 'transfer',
    categoryId: null,
    toAccountId: id(2),
    toAmount: '300',
    amount: '300',
    date: '2026-03-12',
  }),
  transaction({ amount: '999', date: '2026-04-01' }),
]

const workspace = (patch: Partial<Workspace> = {}): Workspace => ({
  profile: { displayName: 'Test Person', email: null, onboardedAt: '2026-01-01T00:00:00Z' },
  preferences: {
    currency: 'USD',
    theme: 'system',
    dateFormat: 'medium',
    defaultMonthlyBudget: null,
  },
  // Current balances reflect every entry in `ledger`.
  accounts: withBalances(
    [account(1, { initialBalance: '1000' }), account(2, { type: 'savings' })],
    ledger,
  ),
  categories: [
    category(10, { name: 'Food and dining', isDefault: true }),
    category(11, { name: 'Salary', kind: 'income' }),
  ],
  budgets: [],
  goals: [],
  contributions: [],
  recurring: [],
  rates: [],
  notifications: { read: [], muted: [] },
  ...patch,
})

describe('report figures', () => {
  const report = buildReport(workspace(), ledger, march, '2026-06-01')

  it('opens with the balance at the end of the day before and closes on the last day', () => {
    expect(report.opening.net).toBe('1450')
    expect(report.closing.net).toBe('2129.7')
  })

  it('leaves transfers out of income and expenses', () => {
    expect(report.totals.income).toBe('800')
    expect(report.totals.expense).toBe('120.3')
    expect(report.counts).toEqual({ income: 1, expense: 2, transfer: 1 })
  })

  it('explains the whole change in balance', () => {
    const bridged = new Big(report.opening.net).plus(report.totals.net).plus(report.otherChange)
    expect(bridged.toFixed()).toBe(report.closing.net)
    expect(report.otherChange).toBe('0')
  })

  it('shows both sides of a transfer on the account lines', () => {
    const [main, savings] = report.accounts
    expect(main).toMatchObject({ opening: '1450', transfersOut: '300', closing: '1829.7' })
    expect(savings).toMatchObject({ opening: '0', transfersIn: '300', closing: '300' })
  })

  it('stops at today while a period is running', () => {
    const partial = buildReport(workspace(), ledger, march, '2026-03-10')
    expect(partial.through).toBe('2026-03-10')
    expect(partial.totals.expense).toBe('120.1')
    expect(partial.transactions.every((t) => t.date <= '2026-03-10')).toBe(true)
  })

  it('asks for history far enough back to compare with the previous period', () => {
    expect(reportLedgerStart(march, '2026-06-01') <= '2026-02-01').toBe(true)
  })

  it('sums monthly budgets over the months of the period', () => {
    const budgeted = workspace({
      budgets: ['2026-02', '2026-03'].map((month, n) => ({
        id: id(900 + n),
        month,
        categoryId: id(10),
        amount: '100',
        currency: 'USD' as const,
      })),
    })
    const result = buildReport(
      budgeted,
      ledger,
      { from: '2026-02-01', to: '2026-03-31' },
      '2026-06-01',
    )
    expect(result.budgets).toMatchObject([
      { months: 2, limit: '200', spent: '170.3', remaining: '29.7', status: 'approaching' },
    ])
  })
})

describe('report document', () => {
  const build = (language: Language, includeTransactions = true) =>
    buildReportDocument(buildReport(workspace(), ledger, march, '2026-06-01'), workspace(), {
      t: translator(language),
      language,
      includeTransactions,
    })

  it('formats money and names starter categories in the chosen language', () => {
    const english = build('en')
    const khmer = build('km')
    expect(english.figures[1]!.value).toBe('$800.00')
    const spending = (doc: typeof english) => doc.sections.find((s) => s.id === 'spending')!
    expect(spending(english).rows[0]!.cells[0]).toBe('Food and dining')
    expect(spending(khmer).rows[0]!.cells[0]).toBe('អាហារ និងភេសជ្ជៈ')
    // Names people chose stay as written.
    expect(khmer.sections.find((s) => s.id === 'earning')!.rows[0]!.cells[0]).toBe('Salary')
  })

  it('includes the transaction list only when asked', () => {
    expect(build('en').sections.map((s) => s.id)).toContain('transactions')
    expect(build('en', false).sections.map((s) => s.id)).not.toContain('transactions')
  })

  it('gives every row as many cells as there are columns', () => {
    for (const section of build('en').sections) {
      for (const row of section.rows) expect(row.cells).toHaveLength(section.columns.length)
    }
  })
})

const fontFile = (path: string) =>
  new Uint8Array(readFileSync(`node_modules/@expo-google-fonts/${path}`))
const files = {
  latinRegular: fontFile('geist/400Regular/Geist_400Regular.ttf'),
  latinBold: fontFile('geist/600SemiBold/Geist_600SemiBold.ttf'),
  khmerRegular: fontFile('noto-sans-khmer/400Regular/NotoSansKhmer_400Regular.ttf'),
  khmerBold: fontFile('noto-sans-khmer/600SemiBold/NotoSansKhmer_600SemiBold.ttf'),
}

describe('PDF text', () => {
  const fonts = loadFontSet(files)

  it('chooses a font per script and reports characters nothing can draw', () => {
    const mixed = toRuns('ចំណាយ $5 ៛', fonts, 'regular')
    expect(mixed.replaced).toBe(false)
    expect(mixed.runs.map((r) => r.font.name)).toContain('NotoSansKhmer-Regular')
    expect(mixed.runs.map((r) => r.font.name)).toContain('Geist-Regular')
    expect(toRuns('漢', fonts, 'regular').replaced).toBe(true)
  })

  it('reorders Khmer vowels written before their consonant', () => {
    const khmer = fonts.regular.khmer
    // Typed consonant first, drawn vowel first.
    const ka = khmer.shape('ក')[0]!.id
    const shaped = khmer.shape('កេ').map((g) => g.id)
    expect(shaped).toHaveLength(2)
    expect(shaped[1]).toBe(ka)
  })

  it('never breaks a line between a subscript sign and its consonant', () => {
    const measure = (value: string) => shapeLine(value, fonts, 'regular', 10).width
    const text = 'ហិរញ្ញវត្ថុ'.repeat(4)
    const lines = wrapText(text, 24, measure, 'km-KH')
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.join('')).toBe(text)
    for (const line of lines) {
      expect(line.endsWith('្')).toBe(false)
      expect(line.startsWith('្')).toBe(false)
    }
  })
})

describe('PDF file', () => {
  const state = createDemoState('2026-11-27')
  const demo = toWorkspace(state)

  it.each(['en', 'km'] as const)(
    'renders a paged %s statement from demo data',
    async (language) => {
      const report = buildReport(
        demo,
        state.transactions,
        { from: '2026-01-01', to: '2026-12-31' },
        '2026-11-27',
      )
      const labels: string[] = []
      const document = buildReportDocument(report, demo, {
        t: translator(language),
        language,
        includeTransactions: true,
        demo: true,
      })
      const bytes = await renderReportPdf(
        {
          ...document,
          pageLabel: (page, pages) => {
            labels.push(`${page}/${pages}`)
            return document.pageLabel(page, pages)
          },
        },
        files,
      )
      const text = Buffer.from(bytes).toString('latin1')
      expect(text.startsWith('%PDF-1.7')).toBe(true)
      expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
      const pages = text.match(/\/Type \/Page \/Parent/g)!.length
      expect(pages).toBeGreaterThan(3)
      expect(labels).toHaveLength(pages)
      expect(labels.at(-1)).toBe(`${pages}/${pages}`)
      // Cross-reference offsets must point at their objects.
      const start = Number(text.match(/startxref\n(\d+)/)![1])
      const offsets = [...text.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
      offsets.forEach((offset, index) => {
        expect(text.slice(offset, offset + 12)).toMatch(new RegExp(`^${index + 1} 0 obj`))
      })
    },
    30_000,
  )
})
