<script setup lang="ts">
import { startOfMonth, subMonths } from 'date-fns'
import { budgetProgress } from '#shared/finance/budgets'
import { mergeMissing } from '#shared/finance/currency'
import {
  formatMonth,
  inRange,
  monthOf,
  parseDate,
  previousRange,
  shiftDays,
  toISODate,
  todayISO,
} from '#shared/finance/dates'
import { buildInsights } from '#shared/finance/insights'
import {
  balanceHistory,
  categoryTotals,
  monthlySeries,
  netWorth,
  periodTotals,
} from '#shared/finance/ledger'
import { sortTransactions } from '#shared/finance/query'
import { upcomingPayments } from '#shared/finance/recurring'
import { goalProgress, netAllocated } from '#shared/finance/savings'

definePageMeta({ layout: 'app', title: 'Overview' })
useHead({ title: 'Overview' })

const { store, data, currency, accountsById, categoriesById, money, date } = useWorkspace()
const { preset, custom, range } = usePeriod('overview')
const editor = useTransactionEditor()
const theme = useChartTheme()
const today = todayISO()

const trendRange = computed(() => {
  const to = range.value.to
  const sixBack = toISODate(startOfMonth(subMonths(parseDate(to), 5)))
  return { from: range.value.from < sixBack ? range.value.from : sixBack, to }
})
watchEffect(() => {
  const earliest = [previousRange(range.value).from, trendRange.value.from].sort()[0]!
  store.ensureLedger(earliest)
})

const ledger = computed(() => store.ledger)
const worth = computed(() => netWorth(data.value.accounts, store.reporting))
const totals = computed(() =>
  periodTotals(ledger.value, data.value.accounts, range.value, store.reporting),
)
const history = computed(() => {
  const to = range.value.to < today ? range.value.to : today
  // A period that has only just started still shows the past month of movement.
  const minimum = shiftDays(to, -29)
  const from = range.value.to >= today && range.value.from > minimum ? minimum : range.value.from
  return balanceHistory(data.value.accounts, ledger.value, { from, to }, store.reporting)
})
const trend = computed(() =>
  monthlySeries(ledger.value, data.value.accounts, trendRange.value, store.reporting),
)
const spending = computed(() =>
  categoryTotals(ledger.value, data.value.accounts, range.value, store.reporting),
)
const allocated = computed(() =>
  netAllocated(data.value.goals, data.value.contributions, range.value, store.reporting),
)

const budgetMonth = computed(() => monthOf(range.value.to < today ? range.value.to : today))
const budgets = computed(() =>
  data.value.budgets
    .filter((b) => b.month === budgetMonth.value)
    .map((b) => budgetProgress(b, ledger.value, data.value.accounts, data.value.rates)),
)
const overall = computed(() => budgets.value.find((p) => !p.budget.categoryId))
const pressing = computed(() =>
  [...budgets.value]
    .sort(
      (a, b) => Number(!!a.budget.categoryId) - Number(!!b.budget.categoryId) || b.ratio - a.ratio,
    )
    .slice(0, 4),
)

const recent = computed(() =>
  sortTransactions(ledger.value.filter((t) => inRange(t.date, range.value))).slice(0, 7),
)
const goals = computed(() =>
  data.value.goals
    .map((g) => goalProgress(g, data.value.contributions, today))
    .filter((p) => !p.completed)
    .slice(0, 4),
)
const upcoming = computed(() => upcomingPayments(data.value.recurring, today, 30).slice(0, 6))
const insights = computed(() => buildInsights(data.value, ledger.value, range.value, today))
const missing = computed(() =>
  mergeMissing(
    worth.value.missing,
    totals.value.missing,
    allocated.value.missing,
    ...budgets.value.map((b) => b.missing),
  ),
)

const trendLabels = computed(() =>
  trend.value.map((m) => formatMonth(m.month, trend.value.length > 12 ? 'MMM yy' : 'MMM')),
)
const trendOption = computed(() =>
  chartOption(theme.value, currency.value, trendLabels.value, [
    { name: 'Income', color: theme.value.income, data: trend.value.map((m) => m.income) },
    { name: 'Expenses', color: theme.value.expense, data: trend.value.map((m) => m.expense) },
  ]),
)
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

    <div v-if="!data.accounts.length" class="panel">
      <EmptyState
        icon="i-lucide-wallet"
        title="Add your first account"
        description="Balances and summaries start from an account."
      >
        <UButton to="/app/accounts">Go to accounts</UButton>
      </EmptyState>
    </div>
    <template v-else>
      <div class="panel grid xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div class="min-w-0 p-5">
          <BalanceSummary
            :worth="worth"
            :history="history"
            :currency="currency"
            :date-format="data.preferences.dateFormat"
          />
        </div>
        <section aria-label="Period summary" class="border-default p-5 max-xl:border-t xl:border-s">
          <dl class="grid gap-x-8 divide-muted text-sm sm:max-xl:grid-cols-2 xl:divide-y">
            <div class="flex items-baseline justify-between py-2.5 xl:first:pt-0">
              <dt class="text-muted">Income</dt>
              <dd class="figure font-semibold text-positive">{{ money(totals.income) }}</dd>
            </div>
            <div class="flex items-baseline justify-between py-2.5">
              <dt class="text-muted">Expenses</dt>
              <dd class="figure font-semibold text-highlighted">{{ money(totals.expense) }}</dd>
            </div>
            <div class="flex items-baseline justify-between py-2.5">
              <dt class="text-muted">Net cash flow</dt>
              <dd
                class="figure text-lg font-semibold"
                :class="totals.net.startsWith('-') ? 'text-negative' : 'text-highlighted'"
              >
                {{ money(totals.net, currency, { signed: true }) }}
              </dd>
            </div>
            <div class="flex items-baseline justify-between py-2.5">
              <dt class="text-muted">Savings rate</dt>
              <dd class="figure font-semibold text-highlighted">
                {{ totals.savingsRate === null ? '—' : `${Math.round(totals.savingsRate * 100)}%` }}
              </dd>
            </div>
            <div class="flex items-baseline justify-between gap-3 py-2.5">
              <dt class="text-muted">
                Set aside for goals
                <span class="block text-xs">Part of cash flow, not extra spending</span>
              </dt>
              <dd class="figure font-semibold text-highlighted">{{ money(allocated.total) }}</dd>
            </div>
            <div class="py-2.5 xl:last:pb-0">
              <div class="flex items-baseline justify-between">
                <dt class="text-muted">{{ formatMonth(budgetMonth, 'MMMM') }} budget used</dt>
                <dd class="figure font-semibold text-highlighted">
                  {{ overall ? `${Math.round(overall.ratio * 100)}%` : '—' }}
                </dd>
              </div>
              <dd class="mt-2">
                <Meter
                  v-if="overall"
                  :ratio="overall.ratio"
                  :tone="budgetView(overall.status).tone"
                  label="Monthly budget used"
                />
                <PanelLink v-else to="/app/budgets" label="Set a monthly budget" />
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <InsightList :insights="insights" />

      <div class="grid gap-4 xl:grid-cols-5">
        <Panel
          title="Income and expenses"
          :description="`Monthly, ${formatMonth(trend[0]?.month ?? budgetMonth, 'MMM yyyy')} to ${formatMonth(trend.at(-1)?.month ?? budgetMonth, 'MMM yyyy')}`"
          class="xl:col-span-3"
        >
          <ChartFrame
            :option="trendOption"
            label="Monthly income and expenses"
            :head="['Month', 'Income', 'Expenses']"
            :rows="trend.map((m) => [formatMonth(m.month), money(m.income), money(m.expense)])"
          />
        </Panel>
        <Panel title="Spending by category" class="xl:col-span-2">
          <template #actions><PanelLink to="/app/analytics" label="Analytics" /></template>
          <SpendingList :totals="spending" :categories="categoriesById" :currency="currency" />
        </Panel>
      </div>

      <div class="grid gap-4 xl:grid-cols-3">
        <Panel title="Recent transactions" flush class="xl:col-span-2">
          <template #actions><PanelLink to="/app/transactions" label="View all" /></template>
          <EmptyState
            v-if="!recent.length"
            compact
            icon="i-lucide-receipt"
            title="No transactions in this period"
          >
            <UButton size="sm" @click="editor.create()">Add transaction</UButton>
          </EmptyState>
          <ul v-else class="divide-y divide-muted border-t border-muted">
            <li v-for="item in recent" :key="item.id">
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
        <Panel title="Upcoming payments" description="Next 30 days">
          <template #actions><PanelLink to="/app/recurring" label="Manage" /></template>
          <UpcomingList :items="upcoming" />
        </Panel>
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <Panel title="Budgets" :description="formatMonth(budgetMonth)">
          <template #actions><PanelLink to="/app/budgets" label="All budgets" /></template>
          <EmptyState
            v-if="!pressing.length"
            compact
            icon="i-lucide-gauge"
            title="No budgets for this month"
          />
          <div v-else class="space-y-4">
            <BudgetRow
              v-for="item in pressing"
              :key="item.budget.id"
              :progress="item"
              :category="categoriesById.get(item.budget.categoryId ?? '')"
              compact
            />
          </div>
        </Panel>
        <Panel title="Savings goals">
          <template #actions><PanelLink to="/app/goals" label="All goals" /></template>
          <EmptyState v-if="!goals.length" compact icon="i-lucide-target" title="No active goals" />
          <div v-else class="space-y-4">
            <GoalRow v-for="item in goals" :key="item.goal.id" :progress="item" />
          </div>
        </Panel>
      </div>
    </template>
  </div>
</template>
