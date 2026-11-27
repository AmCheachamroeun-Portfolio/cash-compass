<script setup lang="ts">
import { Tally } from '#shared/finance/currency'
import { formatMonth, monthOf, todayISO } from '#shared/finance/dates'
import { netWorth } from '#shared/finance/ledger'
import { compareMoney, formatMoney } from '#shared/finance/money'
import { goalProgress, type GoalProgress } from '#shared/finance/savings'
import type { Contribution, SavingsGoal } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'Savings Goals' })
useHead({ title: 'Savings Goals' })

const { store, data, currency, money } = useWorkspace()
const confirm = useConfirm()
const { run } = useAction()

const goals = computed(() =>
  data.value.goals
    .map((g) => goalProgress(g, data.value.contributions, todayISO()))
    .sort((a, b) => Number(a.completed) - Number(b.completed)),
)
const totals = computed(() => {
  const saved = new Tally(currency.value, data.value.rates)
  const target = new Tally(currency.value, data.value.rates)
  const remaining = new Tally(currency.value, data.value.rates)
  for (const g of goals.value) {
    saved.add(g.saved, g.goal.currency)
    target.add(g.goal.targetAmount, g.goal.currency)
    remaining.add(g.remaining, g.goal.currency)
  }
  return {
    saved: saved.value,
    target: target.value,
    remaining: remaining.value,
    missing: saved.missing,
  }
})
const assets = computed(() => netWorth(data.value.accounts, store.reporting).assets)
const overAllocated = computed(() => compareMoney(totals.value.saved, assets.value) > 0)

const formOpen = ref(false)
const editing = ref<SavingsGoal | null>(null)
const moving = ref<{ goal: GoalProgress; kind: Contribution['kind'] } | null>(null)
const historyId = ref<string | null>(null)
const historyGoal = computed(() => goals.value.find((g) => g.goal.id === historyId.value) ?? null)

function edit(goal: SavingsGoal | null) {
  editing.value = goal
  formOpen.value = true
}

async function remove(goal: SavingsGoal) {
  const yes = await confirm.ask({
    title: `Delete “${goal.name}”?`,
    description:
      'The goal and its contribution history are removed. Account balances are not affected.',
    confirmLabel: 'Delete goal',
    destructive: true,
  })
  if (yes) await run(() => store.mutate((repo) => repo.deleteGoal(goal.id)), 'Goal deleted')
}

const menu = (goal: SavingsGoal) => [
  { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => edit(goal) },
  {
    label: 'Delete',
    icon: 'i-lucide-trash-2',
    color: 'error' as const,
    onSelect: () => remove(goal),
  },
]
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <p class="max-w-xl text-sm text-muted">
        Goals earmark money you already hold. Adding to a goal never moves money or counts as an
        expense.
      </p>
      <template #actions>
        <UButton icon="i-lucide-plus" @click="edit(null)">New goal</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="totals.missing" :target="currency" />
    <StatStrip
      v-if="goals.length"
      :items="[
        {
          label: 'Set aside',
          value: money(totals.saved),
          hint: `Of ${money(assets)} in your asset accounts`,
        },
        { label: 'Combined target', value: money(totals.target) },
        { label: 'Still to save', value: money(totals.remaining) },
      ]"
    />
    <p
      v-if="overAllocated"
      role="status"
      class="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/8 px-3.5 py-2.5 text-[13px]"
    >
      <UIcon name="i-lucide-triangle-alert" class="size-4 text-caution" />
      You have set aside more than your accounts currently hold.
    </p>

    <div v-if="!goals.length" class="panel">
      <EmptyState
        icon="i-lucide-target"
        title="No savings goals yet"
        description="Name something you are saving for and track how close you are."
      >
        <UButton @click="edit(null)">New goal</UButton>
      </EmptyState>
    </div>
    <ul v-else class="grid gap-4 md:grid-cols-2">
      <li v-for="item in goals" :key="item.goal.id" class="panel flex flex-col p-5">
        <div class="flex items-start gap-3">
          <IconTile :icon="item.goal.icon" :color="item.goal.color" size="lg" />
          <div class="min-w-0 flex-1">
            <h2 class="truncate text-sm font-semibold text-highlighted">{{ item.goal.name }}</h2>
            <p
              class="text-xs"
              :class="
                item.completed ? 'text-positive' : item.overdue ? 'text-caution' : 'text-muted'
              "
            >
              <template v-if="item.completed">Complete</template>
              <template v-else-if="item.overdue">Target date has passed</template>
              <template v-else-if="item.goal.targetDate"
                >By {{ formatMonth(monthOf(item.goal.targetDate)) }}</template
              >
              <template v-else>No target date</template>
            </p>
          </div>
          <UDropdownMenu :items="menu(item.goal)" :content="{ align: 'end' }">
            <UButton
              icon="i-lucide-ellipsis"
              color="neutral"
              variant="ghost"
              :aria-label="`Actions for ${item.goal.name}`"
            />
          </UDropdownMenu>
        </div>
        <p class="display-figure mt-5 text-3xl font-semibold text-highlighted">
          {{ formatMoney(item.saved, item.goal.currency) }}
          <span class="text-sm font-normal tracking-normal text-muted"
            >of {{ formatMoney(item.goal.targetAmount, item.goal.currency) }}</span
          >
        </p>
        <Meter :ratio="item.ratio" :label="`${item.goal.name} progress`" class="mt-3" />
        <div class="figure mt-2 flex justify-between gap-3 text-xs text-muted">
          <span
            >{{ Math.floor(item.ratio * 100) }}% ·
            {{ formatMoney(item.remaining, item.goal.currency) }} to go</span
          >
          <span v-if="item.monthlyNeeded"
            >{{ formatMoney(item.monthlyNeeded, item.goal.currency) }} a month</span
          >
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <UButton
            size="sm"
            icon="i-lucide-plus"
            @click="moving = { goal: item, kind: 'contribution' }"
            >Add money</UButton
          >
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            icon="i-lucide-minus"
            :disabled="compareMoney(item.saved, '0') <= 0"
            @click="moving = { goal: item, kind: 'withdrawal' }"
            >Withdraw</UButton
          >
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-lucide-history"
            class="ms-auto"
            @click="historyId = item.goal.id"
            >History</UButton
          >
        </div>
      </li>
    </ul>

    <LazyGoalForm v-if="formOpen" v-model:open="formOpen" :goal="editing" />
    <LazyContributionForm
      v-if="moving"
      :progress="moving.goal"
      :kind="moving.kind"
      @close="moving = null"
    />
    <LazyContributionHistory v-if="historyGoal" :progress="historyGoal" @close="historyId = null" />
  </div>
</template>
