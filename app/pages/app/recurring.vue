<script setup lang="ts">
import { Tally, mergeMissing } from '#shared/finance/currency'
import { todayISO } from '#shared/finance/dates'
import { describeFrequency, monthlyEquivalent, upcomingPayments } from '#shared/finance/recurring'
import type { RecurringRule } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'Recurring Payments' })
useHead({ title: 'Recurring Payments' })

const { store, data, currency, accountsById, categoriesById, money, date } = useWorkspace()
const confirm = useConfirm()
const { run } = useAction()

const VIEWS = [
  { value: 'all', label: 'All' },
  { value: 'subscriptions', label: 'Subscriptions' },
  { value: 'income', label: 'Income' },
  { value: 'paused', label: 'Paused' },
] as const
const view = ref<(typeof VIEWS)[number]['value']>('all')
const rules = computed(() =>
  data.value.recurring
    .filter((r) =>
      view.value === 'subscriptions'
        ? r.isSubscription
        : view.value === 'income'
          ? r.type === 'income'
          : view.value === 'paused'
            ? r.status === 'paused'
            : true,
    )
    .sort(
      (a, b) =>
        a.status.localeCompare(b.status) || (a.nextDate ?? '9').localeCompare(b.nextDate ?? '9'),
    ),
)

/** Average monthly cost of active schedules. */
const monthly = (predicate: (r: RecurringRule) => boolean) => {
  const tally = new Tally(currency.value, data.value.rates)
  let count = 0
  for (const rule of data.value.recurring) {
    if (rule.status !== 'active' || !rule.nextDate || !predicate(rule)) continue
    count += 1
    tally.add(
      monthlyEquivalent(rule.amount, rule.frequency, rule.interval),
      accountsById.value.get(rule.accountId)!.currency,
    )
  }
  return { total: tally.value, missing: tally.missing, count }
}
const subscriptions = computed(() => monthly((r) => r.isSubscription))
const expenses = computed(() => monthly((r) => r.type === 'expense'))
const income = computed(() => monthly((r) => r.type === 'income'))
const upcoming = computed(() => upcomingPayments(data.value.recurring, todayISO(), 30).slice(0, 12))

const open = ref(false)
const editing = ref<RecurringRule | null>(null)
function edit(rule: RecurringRule | null) {
  editing.value = rule
  open.value = true
}

const setStatus = (rule: RecurringRule, active: boolean) =>
  run(
    async () => {
      await store.mutate((repo) =>
        repo.setRecurringStatus(rule.id, active ? 'active' : 'paused', todayISO()),
      )
      await store.recordDuePayments()
    },
    active ? 'Schedule resumed' : 'Schedule paused',
  )

async function remove(rule: RecurringRule) {
  const yes = await confirm.ask({
    title: `Delete “${rule.name}”?`,
    description: 'No further transactions will be created. Those already recorded are kept.',
    confirmLabel: 'Delete schedule',
    destructive: true,
  })
  if (yes)
    await run(() => store.mutate((repo) => repo.deleteRecurring(rule.id)), 'Schedule deleted')
}

const menu = (rule: RecurringRule) => [
  { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => edit(rule) },
  {
    label: 'Delete',
    icon: 'i-lucide-trash-2',
    color: 'error' as const,
    onSelect: () => remove(rule),
  },
]
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <UFieldGroup>
        <UButton
          v-for="option in VIEWS"
          :key="option.value"
          color="neutral"
          :variant="view === option.value ? 'solid' : 'outline'"
          :aria-pressed="view === option.value"
          size="sm"
          @click="view = option.value"
        >
          {{ option.label }}
        </UButton>
      </UFieldGroup>
      <template #actions>
        <UButton icon="i-lucide-plus" @click="edit(null)">New schedule</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="mergeMissing(expenses.missing, income.missing)" :target="currency" />
    <StatStrip
      :items="[
        {
          label: 'Subscriptions per month',
          value: money(subscriptions.total),
          hint: `${subscriptions.count} active`,
        },
        {
          label: 'Recurring payments per month',
          value: money(expenses.total),
          hint: 'Includes subscriptions',
        },
        {
          label: 'Recurring income per month',
          value: money(income.total),
          hint: 'Averaged across billing cycles',
        },
      ]"
    />

    <div class="grid items-start gap-4 xl:grid-cols-3">
      <div class="panel overflow-hidden xl:col-span-2">
        <EmptyState
          v-if="!rules.length"
          icon="i-lucide-repeat"
          title="Nothing here yet"
          description="Schedule rent, salary or subscriptions and they are recorded when due."
        >
          <UButton @click="edit(null)">New schedule</UButton>
        </EmptyState>
        <ul v-else class="divide-y divide-muted">
          <li v-for="rule in rules" :key="rule.id" class="flex items-center gap-3 px-4 py-3.5">
            <IconTile
              :icon="categoriesById.get(rule.categoryId ?? '')?.icon ?? 'repeat'"
              :color="categoriesById.get(rule.categoryId ?? '')?.color"
            />
            <div class="min-w-0 flex-1" :class="{ 'opacity-65': rule.status === 'paused' }">
              <p class="truncate text-sm font-medium text-highlighted">{{ rule.name }}</p>
              <p class="truncate text-xs text-muted">
                {{ describeFrequency(rule.frequency, rule.interval) }} ·
                {{ accountsById.get(rule.accountId)?.name }}
              </p>
              <p class="truncate text-xs text-muted">
                <template v-if="rule.status === 'paused'">Paused</template>
                <template v-else-if="rule.nextDate">Next {{ date(rule.nextDate) }}</template>
                <template v-else>Ended</template>
              </p>
            </div>
            <div class="text-right">
              <p
                class="figure text-sm font-semibold"
                :class="rule.type === 'income' ? 'text-positive' : 'text-highlighted'"
              >
                {{ rule.type === 'income' ? '+' : '−'
                }}{{ money(rule.amount, accountsById.get(rule.accountId)?.currency) }}
              </p>
              <p
                v-if="rule.frequency !== 'monthly' || rule.interval !== 1"
                class="figure text-xs text-muted"
              >
                {{
                  money(
                    monthlyEquivalent(rule.amount, rule.frequency, rule.interval),
                    accountsById.get(rule.accountId)?.currency,
                  )
                }}/mo
              </p>
            </div>
            <USwitch
              :model-value="rule.status === 'active'"
              :aria-label="`${rule.name} active`"
              @update:model-value="setStatus(rule, $event)"
            />
            <UDropdownMenu :items="menu(rule)" :content="{ align: 'end' }">
              <UButton
                icon="i-lucide-ellipsis-vertical"
                color="neutral"
                variant="ghost"
                :aria-label="`Actions for ${rule.name}`"
              />
            </UDropdownMenu>
          </li>
        </ul>
      </div>
      <Panel title="Upcoming" description="Next 30 days">
        <UpcomingList :items="upcoming" />
      </Panel>
    </div>
    <p class="text-xs text-muted">
      Due items are recorded when you open CashCompass, each exactly once.
    </p>
    <LazyRecurringForm
      v-if="open"
      v-model:open="open"
      :rule="editing"
      :subscription="view === 'subscriptions'"
    />
  </div>
</template>
