<script setup lang="ts">
import Big from 'big.js'
import { startOfMonth, subMonths } from 'date-fns'
import { budgetProgress } from '#shared/finance/budgets'
import { Tally, convert, mergeMissing } from '#shared/finance/currency'
import {
  daysBetween,
  formatDate,
  formatMonth,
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
import { formatMoney, ratio, roundMoney, subtractMoney, sumMoney } from '#shared/finance/money'
import { goalProgress, netAllocated, savedAmount } from '#shared/finance/savings'

definePageMeta({ layout: 'app', title: 'Analytics' })
useHead({ title: 'Analytics' })

const { store, data, currency, accountsById, categoriesById, money, date } = useWorkspace()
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
watchEffect(() => {
  store.ensureLedger(
    [
      trendRange.value.from,
      `${shiftMonth(compareMonth.value, -1)}-01`,
      shiftDays(range.value.from, -1),
    ].sort()[0]!,
  )
})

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
  months.value.map((m) => formatMonth(m.month, months.value.length > 12 ? 'MMM yy' : 'MMM')),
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
  chartOption(theme.value, currency.value, monthLabels.value, [
    { name: 'Income', color: theme.value.income, data: months.value.map((m) => m.income) },
    { name: 'Expenses', color: theme.value.expense, data: months.value.map((m) => m.expense) },
  ]),
)
const cumulative = computed(() =>
  months.value.map((_, i) => sumMoney(months.value.slice(0, i + 1).map((m) => m.net))),
)
const cashFlow = computed(() =>
  chartOption(theme.value, currency.value, monthLabels.value, [
    { name: 'Monthly net', color: theme.value.accent, data: months.value.map((m) => m.net) },
    { name: 'Running total', color: theme.value.expense, data: cumulative.value, type: 'line' },
  ]),
)

const categoryName = (id: string | null) =>
  categoriesById.value.get(id ?? '')?.name ?? 'Uncategorised'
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
  const ids = new Set(topCategories.value.map((t) => t.categoryId))
  const rest = perMonth.map((list) =>
    sumMoney(list.filter((c) => !ids.has(c.categoryId)).map((c) => c.total)),
  )
  return rest.some((v) => v !== '0')
    ? [
        ...named,
        {
          name: 'Everything else',
          color: theme.value.dark ? '#4a534d' : '#cdcfc9',
          data: rest,
          stack: 'spend',
        },
      ]
    : named
})
const trendOption = computed(() =>
  chartOption(theme.value, currency.value, monthLabels.value, stacked.value),
)

const historyOption = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    history.value.map((p) =>
      formatDate(
        p.date,
        data.value.preferences.dateFormat,
        daysBetween(elapsed.value.from, elapsed.value.to) > 300 ? 'pattern' : 'short',
      ),
    ),
    [
      {
        name: 'Net balance',
        color: theme.value.accent,
        data: history.value.map((p) => p.balance),
        type: 'line',
        area: true,
      },
    ],
    { zeroBased: false },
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
  const value = (amount: string, accountId: string) =>
    convert(amount, accountsById.value.get(accountId)!.currency, currency.value, data.value.rates)
  return store.ledger
    .filter(
      (t) => t.type === 'expense' && inRange(t.date, range.value) && value(t.amount, t.accountId),
    )
    .sort(
      (a, b) =>
        value(b.amount, b.accountId)!.cmp(value(a.amount, a.accountId)!) ||
        b.date.localeCompare(a.date),
    )
    .slice(0, 6)
})

const budgetRows = computed(() =>
  months.value.map((m) => {
    const budget = data.value.budgets.find((b) => b.month === m.month && !b.categoryId)
    if (!budget) return { month: m.month, budget: null, spent: m.expense }
    const progress = budgetProgress(budget, store.ledger, accounts.value, data.value.rates)
    const to = (v: string) => {
      const converted = convert(v, budget.currency, currency.value, data.value.rates)
      return converted ? roundMoney(converted, currency.value) : null
    }
    return { month: m.month, budget: to(budget.amount), spent: to(progress.spent) ?? m.expense }
  }),
)
const budgetOption = computed(() =>
  chartOption(theme.value, currency.value, monthLabels.value, [
    { name: 'Spent', color: theme.value.accent, data: budgetRows.value.map((r) => r.spent) },
    {
      name: 'Budget',
      color: theme.value.expense,
      data: budgetRows.value.map((r) => r.budget ?? 'NaN'),
      type: 'line',
      dashed: true,
    },
  ]),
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
      )
    }
    return tally.value
  }),
)
const savingsOption = computed(() =>
  chartOption(theme.value, currency.value, monthLabels.value, [
    { name: 'Set aside', color: theme.value.accent, data: savings.value, type: 'line', area: true },
  ]),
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
    <PageToolbar>
      <PeriodFilter v-model:preset="preset" v-model:custom="custom" />
      <template #actions>
        <p class="figure text-[13px] text-muted">{{ date(range.from) }} – {{ date(range.to) }}</p>
      </template>
    </PageToolbar>
    <MissingRates :currencies="missing" :target="currency" />
    <StatStrip
      :items="[
        { label: 'Income', value: money(totals.income) },
        { label: 'Expenses', value: money(totals.expense) },
        {
          label: 'Net cash flow',
          value: money(totals.net, currency, { signed: true }),
          tone: totals.net.startsWith('-') ? 'negative' : 'positive',
        },
        {
          label: 'Average spend per month',
          value: money(roundMoney(new Big(totals.expense).div(monthCount || 1), currency)),
          hint: `Over ${monthCount} month${monthCount === 1 ? '' : 's'}`,
        },
        { label: 'Set aside for goals', value: money(allocated.total) },
      ]"
    />

    <div class="grid gap-4 xl:grid-cols-2">
      <Panel title="Income and expenses" description="By month">
        <ChartFrame
          :option="incomeExpense"
          label="Monthly income and expenses"
          :head="['Month', 'Income', 'Expenses']"
          :rows="months.map((m) => [formatMonth(m.month), money(m.income), money(m.expense)])"
        />
      </Panel>
      <Panel title="Cash flow" description="Income minus expenses, with running total">
        <ChartFrame
          :option="cashFlow"
          label="Monthly net cash flow and running total"
          :head="['Month', 'Net', 'Running total']"
          :rows="months.map((m, i) => [formatMonth(m.month), money(m.net), money(cumulative[i]!)])"
        />
      </Panel>
    </div>

    <Panel title="Monthly spending trends" description="Largest categories, month by month">
      <ChartFrame
        :option="trendOption"
        :height="300"
        :empty="!stacked.length"
        label="Monthly spending by category"
        :head="['Month', ...stacked.map((s) => s.name)]"
        :rows="
          months.map((m, i) => [formatMonth(m.month), ...stacked.map((s) => money(s.data[i]!))])
        "
      />
    </Panel>

    <div class="grid items-start gap-4 xl:grid-cols-2">
      <Panel title="Highest spending categories" description="Selected period">
        <SpendingList
          :totals="spending"
          :categories="categoriesById"
          :currency="currency"
          :limit="11"
        />
      </Panel>
      <div class="space-y-4">
        <Panel title="Income sources" description="Selected period">
          <SpendingList
            v-if="earning.length"
            :totals="earning"
            :categories="categoriesById"
            :currency="currency"
          />
          <EmptyState v-else compact icon="i-lucide-banknote" title="No income in this period" />
        </Panel>
        <Panel title="Largest expenses" flush>
          <p v-if="!largest.length" class="px-5 pb-5 text-[13px] text-muted">
            No expenses in this period.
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
      title="Month over month"
      :description="`${formatMonth(comparison.month)} compared with ${formatMonth(comparison.previous)}${comparison.partial ? ', same days' : ''}`"
      flush
    >
      <p v-if="!comparison.rows.length" class="px-5 pb-5 text-[13px] text-muted">
        No spending in either month.
      </p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="text-xs text-muted">
            <tr class="border-b border-default">
              <th scope="col" class="px-4 py-2 sm:px-5 text-left font-medium">Category</th>
              <th scope="col" class="px-2 sm:px-3 text-right font-medium">
                {{ formatMonth(comparison.month, 'MMM') }}
              </th>
              <th scope="col" class="px-2 sm:px-3 text-right font-medium">
                {{ formatMonth(comparison.previous, 'MMM') }}
              </th>
              <th scope="col" class="px-4 text-right font-medium sm:px-5">Change</th>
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
                {{ formatMoney(row.delta, currency, { signed: true }) }}
                <span class="block text-xs text-muted sm:inline-block sm:w-14">{{
                  row.change === null
                    ? 'New'
                    : `${row.change > 0 ? '+' : ''}${Math.round(row.change * 100)}%`
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Panel>

    <Panel
      title="Account balance history"
      description="Net of all active accounts, at today's exchange rates"
    >
      <ChartFrame
        :option="historyOption"
        :empty="history.length < 2"
        label="Net balance history"
        :head="['Date', 'Balance']"
        :rows="history.map((p) => [date(p.date), money(p.balance)])"
      />
    </Panel>

    <div class="grid items-start gap-4 xl:grid-cols-2">
      <Panel title="Budget performance" description="Spending against the overall budget">
        <ChartFrame
          :option="budgetOption"
          :empty="budgetRows.every((r) => !r.budget)"
          label="Spending and overall budget by month"
          :head="['Month', 'Spent', 'Budget']"
          :rows="
            budgetRows.map((r) => [
              formatMonth(r.month),
              money(r.spent),
              r.budget ? money(r.budget) : 'No budget',
            ])
          "
        />
      </Panel>
      <Panel title="Savings progress" description="Total set aside in goals at each month end">
        <ChartFrame
          :option="savingsOption"
          :height="180"
          :empty="!data.goals.length"
          label="Total savings by month"
          :head="['Month', 'Saved']"
          :rows="months.map((m, i) => [formatMonth(m.month), money(savings[i]!)])"
        />
        <div v-if="goals.length" class="mt-5 space-y-4 border-t border-muted pt-4">
          <GoalRow v-for="item in goals" :key="item.goal.id" :progress="item" />
        </div>
      </Panel>
    </div>
  </div>
</template>
