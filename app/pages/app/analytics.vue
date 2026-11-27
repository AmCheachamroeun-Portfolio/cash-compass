<script setup lang="ts">
import Big from 'big.js'
import { startOfMonth, subMonths } from 'date-fns'
import { Tally, convert, mergeMissing } from '#shared/finance/currency'
import {
  daysBetween,
  inRange,
  monthOf,
  monthRange,
  monthsInRange,
  parseDate,
  shiftDays,
  shiftMonth,
  toISODate,
  todayISO,
} from '#shared/finance/dates'
import { balanceHistory, categoryTotals, monthlySeries, periodTotals } from '#shared/finance/ledger'
import { ratio, roundMoney, subtractMoney, sumMoney } from '#shared/finance/money'
import { goalProgress, netAllocated, savedAmount } from '#shared/finance/savings'

definePageMeta({ layout: 'app', title: 'nav.analytics' })
const { t, locale } = useLanguage()
useHead({ title: () => t('nav.analytics') })

const { store, data, currency, accountsById, categoriesById, money, date, ...format } =
  useWorkspace()
const { monthName } = format
const options = computed(() => ({ locale: locale.value }))
const { preset, custom, range } = usePeriod('analytics', 'this-year')
const theme = useChartTheme()
const today = todayISO()

/** The period, cut off at today so empty future months are not charted. */
const elapsed = computed(() => ({
  from: range.value.from,
  to: range.value.to > today && range.value.from <= today ? today : range.value.to,
}))
/** Trend charts show at least six months for context. */
const trendRange = computed(() => {
  const to = monthRange(monthOf(elapsed.value.to)).to
  const sixBack = toISODate(startOfMonth(subMonths(parseDate(to), 5)))
  return {
    from: monthsInRange({ from: elapsed.value.from, to }).length < 6 ? sixBack : elapsed.value.from,
    to,
  }
})
const compareMonth = computed(() => monthOf(elapsed.value.to))
const { error: historyError, retry: loadHistory } = useLedgerRange(
  () =>
    [
      trendRange.value.from,
      `${shiftMonth(compareMonth.value, -1)}-01`,
      shiftDays(range.value.from, -1),
    ].sort()[0]!,
)

const accounts = computed(() => data.value.accounts)
const totals = computed(() =>
  periodTotals(store.ledger, accounts.value, range.value, store.reporting),
)
const monthCount = computed(() => monthsInRange(elapsed.value).length)
const spending = computed(() =>
  categoryTotals(store.ledger, accounts.value, range.value, store.reporting),
)
const earning = computed(() =>
  categoryTotals(store.ledger, accounts.value, range.value, store.reporting, 'income'),
)
const months = computed(() =>
  monthlySeries(store.ledger, accounts.value, trendRange.value, store.reporting),
)
const monthLabels = computed(() =>
  months.value.map((m) => monthName(m.month, months.value.length > 12 ? 'MMM yy' : 'MMM')),
)
const history = computed(() =>
  balanceHistory(
    accounts.value,
    store.ledger,
    { from: elapsed.value.from, to: elapsed.value.to < today ? elapsed.value.to : today },
    store.reporting,
  ),
)

const incomeExpense = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    monthLabels.value,
    [
      {
        name: t('overview.income'),
        color: theme.value.income,
        data: months.value.map((m) => m.income),
      },
      {
        name: t('overview.expenses'),
        color: theme.value.expense,
        data: months.value.map((m) => m.expense),
      },
    ],
    options.value,
  ),
)
const cumulative = computed(() =>
  months.value.map((_, i) => sumMoney(months.value.slice(0, i + 1).map((m) => m.net))),
)
const cashFlow = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    monthLabels.value,
    [
      {
        name: t('analysis.monthlyNet'),
        color: theme.value.accent,
        data: months.value.map((m) => m.net),
      },
      {
        name: t('analysis.running'),
        color: theme.value.expense,
        data: cumulative.value,
        type: 'line',
      },
    ],
    options.value,
  ),
)

const categoryName = (id: string | null) =>
  format.categoryName(categoriesById.value.get(id ?? '')) ?? t('term.uncategorised')
const topCategories = computed(() =>
  categoryTotals(store.ledger, accounts.value, trendRange.value, store.reporting).slice(0, 5),
)
const stacked = computed(() => {
  const perMonth = months.value.map((m) =>
    categoryTotals(store.ledger, accounts.value, monthRange(m.month), store.reporting),
  )
  const named = topCategories.value.map((top) => {
    const category = categoriesById.value.get(top.categoryId ?? '')
    return {
      name: categoryName(top.categoryId),
      color: PALETTE[category?.color ?? 'stone'][theme.value.dark ? 1 : 0],
      data: perMonth.map((list) => list.find((c) => c.categoryId === top.categoryId)?.total ?? '0'),
      stack: 'spend',
    }
  })
  const ids = new Set(topCategories.value.map((top) => top.categoryId))
  const rest = perMonth.map((list) =>
    sumMoney(list.filter((c) => !ids.has(c.categoryId)).map((c) => c.total)),
  )
  return rest.some((v) => v !== '0')
    ? [
        ...named,
        {
          name: t('analysis.everythingElse'),
          color: theme.value.dark ? '#4a534d' : '#cdcfc9',
          data: rest,
          stack: 'spend',
        },
      ]
    : named
})
const trendOption = computed(() =>
  chartOption(theme.value, currency.value, monthLabels.value, stacked.value, options.value),
)

const historyOption = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    history.value.map((p) =>
      date(p.date, daysBetween(elapsed.value.from, elapsed.value.to) > 300 ? 'pattern' : 'short'),
    ),
    [
      {
        name: t('overview.netBalance'),
        color: theme.value.accent,
        data: history.value.map((p) => p.balance),
        type: 'line',
        area: true,
      },
    ],
    { zeroBased: false, ...options.value },
  ),
)

const comparison = computed(() => {
  const month = compareMonth.value
  const previous = shiftMonth(month, -1)
  // A month in progress is compared with the same days of the month before.
  const partial = month === monthOf(today)
  const now = partial ? { from: `${month}-01`, to: today } : monthRange(month)
  const sameDay = toISODate(subMonths(parseDate(today), 1))
  const before = partial ? { from: `${previous}-01`, to: sameDay } : monthRange(previous)
  const a = categoryTotals(store.ledger, accounts.value, now, store.reporting)
  const b = categoryTotals(store.ledger, accounts.value, before, store.reporting)
  const ids = [...new Set([...a, ...b].map((c) => c.categoryId))]
  const rows = ids
    .map((id) => {
      const current = a.find((c) => c.categoryId === id)?.total ?? '0'
      const prior = b.find((c) => c.categoryId === id)?.total ?? '0'
      const delta = subtractMoney(current, prior)
      return { id, current, prior, delta, change: ratio(delta, prior) }
    })
    .sort((x, y) => new Big(y.delta).abs().cmp(new Big(x.delta).abs()))
  return { month, previous, partial, rows }
})

const largest = computed(() => {
  // Compared at the rate in force on each date.
  return store.ledger
    .filter((item) => item.type === 'expense' && inRange(item.date, range.value))
    .map((item) => ({
      item,
      value: convert(
        item.amount,
        accountsById.value.get(item.accountId)!.currency,
        currency.value,
        data.value.rates,
        item.date,
      ),
    }))
    .filter((entry) => entry.value !== null)
    .sort((a, b) => b.value!.cmp(a.value!) || b.item.date.localeCompare(a.item.date))
    .slice(0, 6)
    .map((entry) => entry.item)
})

const budgetRows = computed(() =>
  months.value.map((m) => {
    const budget = data.value.budgets.find((b) => b.month === m.month && !b.categoryId)
    if (!budget) return { month: m.month, budget: null, spent: m.expense }
    // A budget in another currency is valued at the month's closing rate; spending
    // keeps the rate of each transaction date.
    const end = monthRange(m.month).to
    const limit = convert(
      budget.amount,
      budget.currency,
      currency.value,
      data.value.rates,
      end > today ? today : end,
    )
    return {
      month: m.month,
      budget: limit ? roundMoney(limit, currency.value) : null,
      spent: m.expense,
    }
  }),
)
const budgetOption = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    monthLabels.value,
    [
      {
        name: t('analysis.spent'),
        color: theme.value.accent,
        data: budgetRows.value.map((r) => r.spent),
      },
      {
        name: t('analysis.budget'),
        color: theme.value.expense,
        data: budgetRows.value.map((r) => r.budget ?? 'NaN'),
        type: 'line',
        dashed: true,
      },
    ],
    options.value,
  ),
)

const savings = computed(() =>
  months.value.map((m) => {
    const end = monthRange(m.month).to
    const tally = new Tally(currency.value, data.value.rates)
    for (const goal of data.value.goals) {
      if (goal.createdAt.slice(0, 10) > end) continue
      tally.add(
        savedAmount(
          goal,
          data.value.contributions.filter((c) => c.date <= end),
        ),
        goal.currency,
        end > today ? today : end,
      )
    }
    return tally.value
  }),
)
const savingsOption = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    monthLabels.value,
    [
      {
        name: t('analysis.setAside'),
        color: theme.value.accent,
        data: savings.value,
        type: 'line',
        area: true,
      },
    ],
    options.value,
  ),
)
const goals = computed(() =>
  data.value.goals.map((g) => goalProgress(g, data.value.contributions, today)),
)
const allocated = computed(() =>
  netAllocated(data.value.goals, data.value.contributions, range.value, store.reporting),
)
const missing = computed(() => mergeMissing(totals.value.missing, allocated.value.missing))
</script>

<template>
  <div class="space-y-4">
    <HistoryAlert :message="historyError" @retry="loadHistory" />
    <PageToolbar>
      <PeriodFilter v-model:preset="preset" v-model:custom="custom" />
      <template #actions>
        <p class="figure text-[13px] text-muted">{{ date(range.from) }} – {{ date(range.to) }}</p>
      </template>
    </PageToolbar>
    <MissingRates :currencies="missing" :target="currency" />
    <StatStrip
      :items="[
        { label: t('overview.income'), value: money(totals.income) },
        { label: t('overview.expenses'), value: money(totals.expense) },
        {
          label: t('overview.netCashFlow'),
          value: money(totals.net, currency, { signed: true }),
          tone: totals.net.startsWith('-') ? 'negative' : 'positive',
        },
        {
          label: t('analysis.average'),
          value: money(roundMoney(new Big(totals.expense).div(monthCount || 1), currency)),
          hint: t('analysis.over', { count: monthCount }),
        },
        { label: t('overview.setAside'), value: money(allocated.total) },
      ]"
    />

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Panel :title="t('overview.incomeExpenses')" :description="t('analysis.byMonth')">
        <ChartFrame
          :option="incomeExpense"
          :label="t('overview.monthlyChart')"
          :head="[t('overview.month'), t('overview.income'), t('overview.expenses')]"
          :rows="months.map((m) => [monthName(m.month), money(m.income), money(m.expense)])"
        />
      </Panel>
      <Panel :title="t('analysis.cashFlow')" :description="t('analysis.cashFlowHint')">
        <ChartFrame
          :option="cashFlow"
          :label="t('analysis.cashFlowChart')"
          :head="[t('overview.month'), t('analysis.net'), t('analysis.running')]"
          :rows="months.map((m, i) => [monthName(m.month), money(m.net), money(cumulative[i]!)])"
        />
      </Panel>
    </div>

    <Panel :title="t('analysis.trends')" :description="t('analysis.trendsHint')">
      <ChartFrame
        :option="trendOption"
        :height="300"
        :empty="!stacked.length"
        :label="t('analysis.trendsChart')"
        :head="[t('overview.month'), ...stacked.map((s) => s.name)]"
        :rows="months.map((m, i) => [monthName(m.month), ...stacked.map((s) => money(s.data[i]!))])"
      />
    </Panel>

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <Panel :title="t('analysis.highest')" :description="t('analysis.selected')">
        <SpendingList
          :totals="spending"
          :categories="categoriesById"
          :currency="currency"
          :limit="11"
        />
      </Panel>
      <div class="space-y-4">
        <Panel :title="t('analysis.sources')" :description="t('analysis.selected')">
          <SpendingList
            v-if="earning.length"
            :totals="earning"
            :categories="categoriesById"
            :currency="currency"
          />
          <EmptyState v-else compact icon="i-lucide-banknote" :title="t('analysis.noIncome')" />
        </Panel>
        <Panel :title="t('analysis.largest')" flush>
          <p v-if="!largest.length" class="px-5 pb-5 text-[13px] text-muted">
            {{ t('analysis.noExpenses') }}
          </p>
          <ul v-else class="divide-y divide-muted border-t border-muted">
            <li v-for="item in largest" :key="item.id">
              <TransactionRow
                :transaction="item"
                :accounts="accountsById"
                :categories="categoriesById"
                :meta="date(item.date, 'short')"
                class="px-5 py-2.5"
              />
            </li>
          </ul>
        </Panel>
      </div>
    </div>

    <Panel
      :title="t('analysis.monthOverMonth')"
      :description="
        t(comparison.partial ? 'analysis.comparedSameDays' : 'analysis.compared', {
          month: monthName(comparison.month),
          previous: monthName(comparison.previous),
        })
      "
      flush
    >
      <p v-if="!comparison.rows.length" class="px-5 pb-5 text-[13px] text-muted">
        {{ t('analysis.neither') }}
      </p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="text-xs text-muted">
            <tr class="border-b border-default">
              <th scope="col" class="px-4 py-2 sm:px-5 text-left font-medium">
                {{ t('analysis.category') }}
              </th>
              <th scope="col" class="px-2 sm:px-3 text-right font-medium">
                {{ monthName(comparison.month, 'MMM') }}
              </th>
              <th scope="col" class="px-2 sm:px-3 text-right font-medium">
                {{ monthName(comparison.previous, 'MMM') }}
              </th>
              <th scope="col" class="px-4 text-right font-medium sm:px-5">
                {{ t('analysis.change') }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-muted">
            <tr v-for="row in comparison.rows" :key="row.id ?? 'none'">
              <th scope="row" class="px-4 py-2.5 sm:px-5 text-left font-normal text-highlighted">
                {{ categoryName(row.id) }}
              </th>
              <td class="figure px-2 sm:px-3 text-right">{{ money(row.current) }}</td>
              <td class="figure px-2 sm:px-3 text-right text-muted">{{ money(row.prior) }}</td>
              <td
                class="figure px-4 text-right whitespace-nowrap sm:px-5"
                :class="
                  row.delta.startsWith('-')
                    ? 'text-positive'
                    : row.delta === '0'
                      ? 'text-muted'
                      : 'text-caution'
                "
              >
                {{ money(row.delta, currency, { signed: true }) }}
                <span class="block text-xs text-muted sm:inline-block sm:w-14">{{
                  row.change === null
                    ? t('analysis.new')
                    : `${row.change > 0 ? '+' : ''}${Math.round(row.change * 100)}%`
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>

    <Panel :title="t('analysis.balanceHistory')" :description="t('analysis.balanceHistoryHint')">
      <ChartFrame
        :option="historyOption"
        :empty="history.length < 2"
        :label="t('analysis.balanceChart')"
        :head="[t('analysis.date'), t('analysis.balance')]"
        :rows="history.map((p) => [date(p.date), money(p.balance)])"
      />
    </Panel>

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <Panel :title="t('analysis.performance')" :description="t('analysis.performanceHint')">
        <ChartFrame
          :option="budgetOption"
          :empty="budgetRows.every((r) => !r.budget)"
          :label="t('analysis.performanceChart')"
          :head="[t('overview.month'), t('analysis.spent'), t('analysis.budget')]"
          :rows="
            budgetRows.map((r) => [
              monthName(r.month),
              money(r.spent),
              r.budget ? money(r.budget) : t('analysis.noBudget'),
            ])
          "
        />
      </Panel>
      <Panel :title="t('analysis.savings')" :description="t('analysis.savingsHint')">
        <ChartFrame
          :option="savingsOption"
          :height="180"
          :empty="!data.goals.length"
          :label="t('analysis.savingsChart')"
          :head="[t('overview.month'), t('analysis.saved')]"
          :rows="months.map((m, i) => [monthName(m.month), money(savings[i]!)])"
        />
        <div v-if="goals.length" class="mt-5 space-y-4 border-t border-muted pt-4">
          <GoalRow v-for="item in goals" :key="item.goal.id" :progress="item" />
        </div>
      </Panel>
    </div>
  </div>
</template>
