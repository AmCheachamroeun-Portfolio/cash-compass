<script setup lang="ts">
import { budgetProgress } from '#shared/finance/budgets'
import { monthOf, shiftDays, todayISO } from '#shared/finance/dates'
import { balanceHistory, categoryTotals, netWorth } from '#shared/finance/ledger'
import { sortTransactions } from '#shared/finance/query'
import { goalProgress } from '#shared/finance/savings'
import { toWorkspace } from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'

/** The real interface components, fed with the same fictional data as the demo. */
const { t } = useLanguage()
const today = todayISO()
const state = createDemoState(today)
const workspace = toWorkspace(state)
const currency = workspace.preferences.currency
const reporting = { currency, rates: workspace.rates }
const accounts = new Map(workspace.accounts.map((a) => [a.id, a]))
const categories = new Map(workspace.categories.map((c) => [c.id, c]))

const worth = netWorth(workspace.accounts, reporting)
const history = balanceHistory(
  workspace.accounts,
  state.transactions,
  { from: shiftDays(today, -150), to: today },
  reporting,
)
const spending = categoryTotals(
  state.transactions,
  workspace.accounts,
  { from: shiftDays(today, -29), to: today },
  reporting,
)
const budgets = workspace.budgets
  .filter((b) => b.month === monthOf(today) && b.categoryId)
  .map((b) => budgetProgress(b, state.transactions, workspace.accounts, workspace.rates))
  .sort((a, b) => b.ratio - a.ratio)
  .slice(0, 3)
const goals = workspace.goals
  .map((g) => goalProgress(g, workspace.contributions, today))
  .slice(0, 3)
const recent = sortTransactions(state.transactions.filter((item) => item.date <= today)).slice(0, 5)
</script>

<template>
  <div
    class="overflow-hidden rounded-xl border border-accented bg-canvas shadow-[0_24px_60px_-36px_rgb(13_16_15/0.35)]"
  >
    <div
      class="flex items-center justify-between gap-3 border-b border-default bg-default px-4 py-3"
    >
      <div class="flex items-center gap-2.5">
        <AppLogo compact class="h-6" />
        <p class="text-sm font-semibold text-highlighted">{{ t('nav.overview') }}</p>
      </div>
      <p class="text-xs text-muted">{{ t('landing.sample') }}</p>
    </div>
    <div class="grid grid-cols-1 gap-3 p-3 sm:p-4 lg:grid-cols-5">
      <div class="panel p-5 lg:col-span-3">
        <BalanceSummary :worth="worth" :history="history" :currency="currency" :height="200" />
      </div>
      <Panel
        :title="t('landing.spending')"
        :description="t('schedule.next30')"
        class="lg:col-span-2"
      >
        <SpendingList :totals="spending" :categories="categories" :currency="currency" :limit="5" />
      </Panel>
      <Panel :title="t('overview.recent')" flush class="lg:col-span-3">
        <ul class="divide-y divide-muted border-t border-muted">
          <li v-for="item in recent" :key="item.id">
            <TransactionRow
              :transaction="item"
              :accounts="accounts"
              :categories="categories"
              class="px-5 py-2.5"
            />
          </li>
        </ul>
      </Panel>
      <div class="space-y-3 lg:col-span-2">
        <Panel :title="t('overview.budgets')">
          <div class="space-y-3.5">
            <BudgetRow
              v-for="item in budgets"
              :key="item.budget.id"
              :progress="item"
              :category="categories.get(item.budget.categoryId!)"
              compact
            />
          </div>
        </Panel>
        <Panel :title="t('overview.goals')">
          <div class="space-y-3.5">
            <GoalRow v-for="item in goals" :key="item.goal.id" :progress="item" />
          </div>
        </Panel>
      </div>
    </div>
  </div>
</template>
