<script setup lang="ts">
import { Tally } from '#shared/finance/currency'
import { monthOf, todayISO } from '#shared/finance/dates'
import { netWorth } from '#shared/finance/ledger'
import { compareMoney } from '#shared/finance/money'
import { goalProgress, type GoalProgress } from '#shared/finance/savings'
import type { Contribution, SavingsGoal } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'nav.goals' })
const { t } = useLanguage()
useHead({ title: () => t('nav.goals') })

const { store, data, currency, money, monthName } = useWorkspace()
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
  // Goals are valued at what they are worth today.
  const today = todayISO()
  for (const g of goals.value) {
    saved.add(g.saved, g.goal.currency, today)
    target.add(g.goal.targetAmount, g.goal.currency, today)
    remaining.add(g.remaining, g.goal.currency, today)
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
    title: t('goals.deleteTitle', { name: goal.name }),
    description: t('goals.deleteDescription'),
    confirmLabel: t('goals.deleteConfirm'),
    destructive: true,
  })
  if (yes) {
    await run(() => store.mutate((repo) => repo.deleteGoal(goal.id)), t('goals.deleted'))
  }
}

const menu = (goal: SavingsGoal) => [
  { label: t('ui.edit'), icon: 'i-lucide-pencil', onSelect: () => edit(goal) },
  {
    label: t('ui.delete'),
    icon: 'i-lucide-trash-2',
    color: 'error' as const,
    onSelect: () => remove(goal),
  },
]
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <p class="max-w-xl text-sm text-muted">{{ t('goals.intro') }}</p>
      <template #actions>
        <UButton icon="i-lucide-plus" @click="edit(null)">{{ t('goals.new') }}</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="totals.missing" :target="currency" />
    <StatStrip
      v-if="goals.length"
      :items="[
        {
          label: t('goals.setAside'),
          value: money(totals.saved),
          hint: t('goals.ofAssets', { amount: money(assets) }),
        },
        { label: t('goals.combined'), value: money(totals.target) },
        { label: t('goals.stillToSave'), value: money(totals.remaining) },
      ]"
    />
    <p
      v-if="overAllocated"
      role="status"
      class="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/8 px-3.5 py-2.5 text-[13px]"
    >
      <UIcon name="i-lucide-triangle-alert" class="size-4 text-caution" />
      {{ t('goals.overAllocated') }}
    </p>

    <div v-if="!goals.length" class="panel">
      <EmptyState
        icon="i-lucide-target"
        :title="t('goals.none')"
        :description="t('goals.noneHint')"
      >
        <UButton @click="edit(null)">{{ t('goals.new') }}</UButton>
      </EmptyState>
    </div>
    <ul v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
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
              <template v-if="item.completed">{{ t('goals.complete') }}</template>
              <template v-else-if="item.overdue">{{ t('goals.passed') }}</template>
              <template v-else-if="item.goal.targetDate">{{
                t('goals.by', { month: monthName(monthOf(item.goal.targetDate)) })
              }}</template>
              <template v-else>{{ t('goals.noDate') }}</template>
            </p>
          </div>
          <UDropdownMenu :items="menu(item.goal)" :content="{ align: 'end' }">
            <UButton
              icon="i-lucide-ellipsis"
              color="neutral"
              variant="ghost"
              :aria-label="t('tx.actionsFor', { name: item.goal.name })"
            />
          </UDropdownMenu>
        </div>
        <p class="display-figure mt-5 text-3xl font-semibold text-highlighted">
          {{ money(item.saved, item.goal.currency) }}
          <span class="text-sm font-normal tracking-normal text-muted">{{
            t('goals.of', { amount: money(item.goal.targetAmount, item.goal.currency) })
          }}</span>
        </p>
        <Meter
          :ratio="item.ratio"
          :label="t('goals.progress', { name: item.goal.name })"
          class="mt-3"
        />
        <div class="figure mt-2 flex justify-between gap-3 text-xs text-muted">
          <span
            >{{ Math.floor(item.ratio * 100) }}% ·
            {{ t('goals.toGo', { amount: money(item.remaining, item.goal.currency) }) }}</span
          >
          <span v-if="item.monthlyNeeded">{{
            t('goals.perMonth', { amount: money(item.monthlyNeeded, item.goal.currency) })
          }}</span>
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <UButton
            size="sm"
            icon="i-lucide-plus"
            @click="moving = { goal: item, kind: 'contribution' }"
            >{{ t('goals.addMoney') }}</UButton
          >
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            icon="i-lucide-minus"
            :disabled="compareMoney(item.saved, '0') <= 0"
            @click="moving = { goal: item, kind: 'withdrawal' }"
            >{{ t('goals.withdraw') }}</UButton
          >
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-lucide-history"
            class="ms-auto"
            @click="historyId = item.goal.id"
            >{{ t('goals.history') }}</UButton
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
