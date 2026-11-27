<script setup lang="ts">
import { startOfMonth, subMonths } from 'date-fns'
import { budgetProgress } from '#shared/finance/budgets'
import { mergeMissing } from '#shared/finance/currency'
import {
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

definePageMeta({ layout: 'app', title: 'nav.overview' })
const { t, language, locale } = useLanguage()
useHead({ title: () => t('nav.overview') })

const { store, data, currency, accountsById, categoriesById, money, date, monthName } =
  useWorkspace()
const { preset, custom, range } = usePeriod('overview')
const editor = useTransactionEditor()
const theme = useChartTheme()
const today = todayISO()

const trendRange = computed(() => {
  const to = range.value.to
  const sixBack = toISODate(startOfMonth(subMonths(parseDate(to), 5)))
  return { from: range.value.from < sixBack ? range.value.from : sixBack, to }
})
const { error: historyError, retry: loadHistory } = useLedgerRange(
  () => [previousRange(range.value).from, trendRange.value.from].sort()[0]!,
)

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
const insights = computed(() =>
  buildInsights(data.value, ledger.value, range.value, today, { t, language: language.value }),
)
const missing = computed(() =>
  mergeMissing(
    worth.value.missing,
    totals.value.missing,
    allocated.value.missing,
    ...budgets.value.map((b) => b.missing),
  ),
)

const trendLabels = computed(() =>
  trend.value.map((m) => monthName(m.month, trend.value.length > 12 ? 'MMM yy' : 'MMM')),
)
const trendOption = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    trendLabels.value,
    [
      {
        name: t('overview.income'),
        color: theme.value.income,
        data: trend.value.map((m) => m.income),
      },
      {
        name: t('overview.expenses'),
        color: theme.value.expense,
        data: trend.value.map((m) => m.expense),
      },
    ],
    { locale: locale.value },
  ),
)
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

    <div v-if="!data.accounts.length" class="panel">
      <EmptyState
        icon="i-lucide-wallet"
        :title="t('overview.firstAccount')"
        :description="t('overview.firstAccountHint')"
      >
        <UButton to="/app/accounts">{{ t('tx.goToAccounts') }}</UButton>
      </EmptyState>
    </div>
    <template v-else>
      <div class="panel grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div class="min-w-0 p-5">
          <BalanceSummary
            :worth="worth"
            :history="history"
            :currency="currency"
            :date-format="data.preferences.dateFormat"
          />
        </div>
        <section
          :aria-label="t('overview.periodSummary')"
          class="border-default p-5 max-xl:border-t xl:border-s"
        >
          <dl class="grid gap-x-8 divide-muted text-sm sm:max-xl:grid-cols-2 xl:divide-y">
            <div class="flex items-baseline justify-between py-2.5 xl:first:pt-0">
              <dt class="text-muted">{{ t('overview.income') }}</dt>
              <dd class="figure font-semibold text-positive">{{ money(totals.income) }}</dd>
            </div>
            <div class="flex items-baseline justify-between py-2.5">
              <dt class="text-muted">{{ t('overview.expenses') }}</dt>
              <dd class="figure font-semibold text-highlighted">{{ money(totals.expense) }}</dd>
            </div>
            <div class="flex items-baseline justify-between py-2.5">
              <dt class="text-muted">{{ t('overview.netCashFlow') }}</dt>
              <dd
                class="figure text-lg font-semibold"
                :class="totals.net.startsWith('-') ? 'text-negative' : 'text-highlighted'"
              >
                {{ money(totals.net, currency, { signed: true }) }}
              </dd>
            </div>
            <div class="flex items-baseline justify-between py-2.5">
              <dt class="text-muted">{{ t('overview.savingsRate') }}</dt>
              <dd class="figure font-semibold text-highlighted">
                {{ totals.savingsRate === null ? '—' : `${Math.round(totals.savingsRate * 100)}%` }}
              </dd>
            </div>
            <div class="flex items-baseline justify-between gap-3 py-2.5">
              <dt class="text-muted">
                {{ t('overview.setAside') }}
                <span class="block text-xs">{{ t('overview.setAsideHint') }}</span>
              </dt>
              <dd class="figure font-semibold text-highlighted">{{ money(allocated.total) }}</dd>
            </div>
            <div class="grid grid-cols-[1fr_auto] items-baseline py-2.5 xl:last:pb-0">
              <dt class="text-muted">
                {{ t('overview.budgetUsed', { month: monthName(budgetMonth, 'MMMM') }) }}
              </dt>
              <dd class="figure font-semibold text-highlighted">
                {{ overall ? `${Math.round(overall.ratio * 100)}%` : '—' }}
              </dd>
              <dd class="col-span-2 mt-2">
                <Meter
                  v-if="overall"
                  :ratio="overall.ratio"
                  :tone="budgetView(overall.status).tone"
                  :label="t('overview.budgetUsedLabel')"
                />
                <PanelLink v-else to="/app/budgets" :label="t('overview.setBudget')" />
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <InsightList :insights="insights" />

      <div class="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Panel
          :title="t('overview.incomeExpenses')"
          :description="
            t('overview.monthlyRange', {
              from: monthName(trend[0]?.month ?? budgetMonth, 'MMM yyyy'),
              to: monthName(trend.at(-1)?.month ?? budgetMonth, 'MMM yyyy'),
            })
          "
          class="xl:col-span-3"
        >
          <ChartFrame
            :option="trendOption"
            :label="t('overview.monthlyChart')"
            :head="[t('overview.month'), t('overview.income'), t('overview.expenses')]"
            :rows="trend.map((m) => [monthName(m.month), money(m.income), money(m.expense)])"
          />
        </Panel>
        <Panel :title="t('overview.spendingByCategory')" class="xl:col-span-2">
          <template #actions
            ><PanelLink to="/app/analytics" :label="t('overview.analytics')"
          /></template>
          <SpendingList :totals="spending" :categories="categoriesById" :currency="currency" />
        </Panel>
      </div>

      <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel :title="t('overview.recent')" flush class="xl:col-span-2">
          <template #actions
            ><PanelLink to="/app/transactions" :label="t('overview.viewAll')"
          /></template>
          <EmptyState
            v-if="!recent.length"
            compact
            icon="i-lucide-receipt"
            :title="t('overview.noneInPeriod')"
          >
            <UButton size="sm" @click="editor.create()">{{ t('tx.add') }}</UButton>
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
        <Panel :title="t('overview.upcoming')" :description="t('schedule.next30')">
          <template #actions
            ><PanelLink to="/app/recurring" :label="t('overview.manage')"
          /></template>
          <UpcomingList :items="upcoming" />
        </Panel>
      </div>

      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel :title="t('overview.budgets')" :description="monthName(budgetMonth)">
          <template #actions
            ><PanelLink to="/app/budgets" :label="t('overview.allBudgets')"
          /></template>
          <EmptyState
            v-if="!pressing.length"
            compact
            icon="i-lucide-gauge"
            :title="t('overview.noBudgets')"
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
        <Panel :title="t('overview.goals')">
          <template #actions
            ><PanelLink to="/app/goals" :label="t('overview.allGoals')"
          /></template>
          <EmptyState
            v-if="!goals.length"
            compact
            icon="i-lucide-target"
            :title="t('overview.noGoals')"
          />
          <div v-else class="space-y-4">
            <GoalRow v-for="item in goals" :key="item.goal.id" :progress="item" />
          </div>
        </Panel>
      </div>
    </template>
  </div>
</template>
