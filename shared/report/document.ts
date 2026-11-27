import Big from 'big.js'
import { categoryLabel } from '../finance/categories'
import { formatDate, formatMonth, shiftDays } from '../finance/dates'
import type { CategoryComparison, Report } from '../finance/report'
import { formatMoney, subtractMoney } from '../finance/money'
import { intlTag, numberLocale, type Language, type Translate } from '../i18n'
import type { CurrencyCode, Money, Transaction, Workspace } from '../types/domain'

export interface ReportColumn {
  label: string
  align: 'start' | 'end'
  /** Share of the table width. */
  width: number
}

export interface ReportRow {
  cells: string[]
  /** Totals and subtotals. */
  strong?: boolean
}

export interface ReportSection {
  id: string
  title: string
  note?: string
  columns: ReportColumn[]
  rows: ReportRow[]
  /** Shown instead of the table when there are no rows. */
  empty?: string
}

export interface ReportFigure {
  label: string
  value: string
  note?: string
  tone?: 'positive' | 'negative'
}

/** A finished, translated report. The preview and the PDF both render exactly this. */
export interface ReportDocument {
  language: Language
  title: string
  period: string
  meta: string[]
  notice?: string
  summaryTitle: string
  figures: ReportFigure[]
  sections: ReportSection[]
  footnotes: string[]
  /** Called once the pages are laid out and their number is known. */
  pageLabel: (page: number, pages: number) => string
  glyphNote: string
  fileName: string
}

export interface DocumentOptions {
  t: Translate
  language: Language
  includeTransactions: boolean
  demo?: boolean
}

export function buildReportDocument(
  report: Report,
  workspace: Workspace,
  { t, language, includeTransactions, demo = false }: DocumentOptions,
): ReportDocument {
  const { dateFormat } = workspace.preferences
  const locale = intlTag(language)
  const money = (value: Money, currency: CurrencyCode = report.currency, signed = false) =>
    formatMoney(value, currency, { locale, signed })
  const date = (value: string) => formatDate(value, dateFormat, 'pattern', language)
  const percent = (value: number, signed = false) =>
    new Intl.NumberFormat(numberLocale(locale), {
      style: 'percent',
      maximumFractionDigits: 0,
      signDisplay: signed ? 'exceptZero' : 'auto',
    }).format(value)
  const dash = '—'

  const accounts = new Map(workspace.accounts.map((a) => [a.id, a]))
  const categories = new Map(workspace.categories.map((c) => [c.id, categoryLabel(c, t)]))
  const categoryName = (id: string | null) => (id && categories.get(id)) || t('term.uncategorised')

  const column = (key: string, width: number, align: ReportColumn['align'] = 'end') => ({
    label: t(key),
    width,
    align,
  })
  const text = (key: string, width: number) => column(key, width, 'start')

  const { totals, previousTotals } = report
  const rate = (value: number | null) => (value === null ? dash : percent(value))
  const tone = (value: Money): ReportFigure['tone'] =>
    new Big(value).lt(0) ? 'negative' : undefined

  const figures: ReportFigure[] = [
    {
      label: t('report.opening'),
      value: money(report.opening.net),
      note: t('report.openingOn', { date: date(shiftDays(report.range.from, -1)) }),
      tone: tone(report.opening.net),
    },
    { label: t('report.income'), value: money(totals.income), tone: 'positive' },
    { label: t('report.expenses'), value: money(totals.expense) },
    {
      label: t('report.closing'),
      value: money(report.closing.net),
      note: t('report.openingOn', { date: date(report.through) }),
      tone: tone(report.closing.net),
    },
    {
      label: t('report.net'),
      value: money(totals.net, report.currency, true),
      tone: tone(totals.net),
    },
    {
      label: t('report.savingsRate'),
      value: rate(totals.savingsRate),
      note: totals.savingsRate === null ? t('report.noIncome') : undefined,
    },
  ]

  const amountRow = (key: string, current: Money, before: Money): ReportRow => ({
    cells: [
      t(key),
      money(current),
      money(before),
      money(subtractMoney(current, before), report.currency, true),
    ],
  })
  const comparison: ReportSection = {
    id: 'comparison',
    title: t('report.comparison'),
    note: t('report.comparisonNote', {
      from: date(report.previous.from),
      to: date(report.previous.to),
    }),
    columns: [
      text('report.measure', 34),
      column('report.thisPeriod', 22),
      column('report.previousPeriod', 22),
      column('report.change', 22),
    ],
    rows: [
      amountRow('report.income', totals.income, previousTotals.income),
      amountRow('report.expenses', totals.expense, previousTotals.expense),
      amountRow('report.net', totals.net, previousTotals.net),
      {
        cells: [
          t('report.savingsRate'),
          rate(totals.savingsRate),
          rate(previousTotals.savingsRate),
          dash,
        ],
      },
    ],
  }

  const bridge: ReportSection = {
    id: 'bridge',
    title: t('report.balanceBridge'),
    columns: [text('report.measure', 70), column('report.amount', 30)],
    rows: [
      { cells: [t('report.opening'), money(report.opening.net)] },
      { cells: [t('report.net'), money(totals.net, report.currency, true)] },
      ...(new Big(report.otherChange).eq(0)
        ? []
        : [
            {
              cells: [t('report.otherChange'), money(report.otherChange, report.currency, true)],
            },
          ]),
      { cells: [t('report.closing'), money(report.closing.net)], strong: true },
    ],
  }

  const accountSection: ReportSection = {
    id: 'accounts',
    title: t('report.accounts'),
    note: t('report.accountsNote'),
    columns: [
      text('report.account', 24),
      column('report.openingShort', 15),
      column('report.in', 15),
      column('report.out', 15),
      column('report.closingShort', 15),
      {
        label: t('report.converted', { currency: report.currency }),
        width: 16,
        align: 'end',
      },
    ],
    rows: report.accounts.map((item) => {
      const { currency, name, archivedAt } = item.account
      const own = (value: Money) => money(value, currency)
      return {
        cells: [
          archivedAt ? t('report.archived', { name }) : name,
          own(item.opening),
          own(new Big(item.income).plus(item.transfersIn).toFixed()),
          own(new Big(item.expense).plus(item.transfersOut).toFixed()),
          own(item.closing),
          item.closingConverted === null ? t('report.noRate') : money(item.closingConverted),
        ],
      }
    }),
  }

  const categorySection = (
    id: string,
    title: string,
    empty: string,
    items: CategoryComparison[],
  ): ReportSection => ({
    id,
    title: t(title),
    empty: t(empty),
    columns: [
      text('report.category', 32),
      column('report.entries', 10),
      column('report.amount', 18),
      column('report.share', 10),
      column('report.previousPeriod', 18),
      column('report.change', 12),
    ],
    rows: items.map((item) => ({
      cells: [
        categoryName(item.categoryId),
        String(item.count),
        money(item.total),
        percent(item.share),
        money(item.previous),
        item.change === null ? dash : percent(item.change, true),
      ],
    })),
  })

  const budgetSection: ReportSection = {
    id: 'budgets',
    title: t('report.budgets'),
    note: report.budgets.length
      ? t('report.budgetsNote', { months: monthSpan(report.budgetMonths, language) })
      : undefined,
    empty: t('report.noBudgets'),
    columns: [
      text('report.budget', 30),
      column('report.limit', 16),
      column('report.spent', 16),
      column('report.remaining', 16),
      column('report.used', 9),
      text('report.status', 13),
    ],
    rows: report.budgets.map((b) => ({
      cells: [
        b.categoryId ? categoryName(b.categoryId) : t('report.overall'),
        money(b.limit, b.currency),
        money(b.spent, b.currency),
        money(b.remaining, b.currency),
        percent(b.ratio),
        t(`budgetStatus.${b.status}`),
      ],
      strong: !b.categoryId,
    })),
  }

  const goalSection: ReportSection = {
    id: 'goals',
    title: t('report.goals'),
    note: report.goals.length ? t('report.goalsNote') : undefined,
    empty: t('report.noGoals'),
    columns: [
      text('report.goal', 26),
      column('report.atStart', 15),
      column('report.added', 15),
      column('report.atEnd', 15),
      column('report.target', 17),
      column('report.progress', 12),
    ],
    rows: report.goals.map((g) => {
      const own = (value: Money, signed = false) => money(value, g.goal.currency, signed)
      return {
        cells: [
          g.goal.name,
          own(g.start),
          own(g.added, true),
          own(g.end),
          own(g.goal.targetAmount),
          percent(g.ratio),
        ],
      }
    }),
  }

  const transactionRow = (item: Transaction): ReportRow => {
    const source = accounts.get(item.accountId)!
    const target = item.toAccountId ? accounts.get(item.toAccountId) : undefined
    const currency = source.currency
    const label =
      item.type === 'transfer'
        ? `${source.name} → ${target?.name ?? dash}`
        : categoryName(item.categoryId)
    const amount =
      item.type === 'transfer'
        ? target && target.currency !== currency
          ? `${money(item.amount, currency)} → ${money(item.toAmount!, target.currency)}`
          : money(item.amount, currency)
        : money(item.type === 'expense' ? `-${item.amount}` : item.amount, currency, true)
    return {
      cells: [
        date(item.date),
        item.description,
        label,
        item.type === 'transfer' ? t('type.transfer') : source.name,
        amount,
      ],
    }
  }
  const transactionColumns = [
    text('report.date', 13),
    text('report.description', 28),
    text('report.category', 22),
    text('report.account', 19),
    column('report.amount', 18),
  ]
  const counts = t('report.counts', report.counts)

  const sections: ReportSection[] = [
    comparison,
    bridge,
    accountSection,
    categorySection('spending', 'report.spending', 'report.noSpending', report.expenseCategories),
    categorySection('earning', 'report.earning', 'report.noIncomeRows', report.incomeCategories),
    budgetSection,
    goalSection,
    {
      id: 'largest',
      title: t('report.largest'),
      note: counts,
      empty: t('report.noSpending'),
      columns: transactionColumns,
      rows: report.largest.map(transactionRow),
    },
  ]
  if (includeTransactions) {
    sections.push({
      id: 'transactions',
      title: t('report.transactions'),
      empty: t('report.noTransactions'),
      columns: transactionColumns,
      rows: report.transactions.map(transactionRow),
    })
  }

  const footnotes = [t('report.ratesNote')]
  if (report.missing.length) {
    footnotes.unshift(
      t('report.missingNote', {
        currencies: report.missing.join(', '),
        currency: report.currency,
      }),
    )
  }

  return {
    language,
    title: t('report.title'),
    period: t('report.periodRange', {
      from: date(report.range.from),
      to: date(report.range.to),
    }),
    meta: [
      t('report.preparedFor', { name: workspace.profile.displayName }),
      t('report.currency', { currency: report.currency }),
      t('report.generated', { date: date(report.generatedOn) }),
      ...(report.through < report.range.to
        ? [t('report.partial', { date: date(report.through) })]
        : []),
    ],
    notice: demo ? t('report.demo') : undefined,
    summaryTitle: t('report.summary'),
    figures,
    sections,
    footnotes,
    pageLabel: (page, pages) => t('report.page', { page, pages }),
    glyphNote: t('report.glyphNote'),
    fileName: `cashcompass-report-${report.range.from}-to-${report.range.to}.pdf`,
  }
}

function monthSpan(months: string[], language: Language): string {
  const name = (month: string) => formatMonth(month, 'MMM yyyy', language)
  const first = months[0]!
  const last = months.at(-1)!
  return first === last ? name(first) : `${name(first)} – ${name(last)}`
}
