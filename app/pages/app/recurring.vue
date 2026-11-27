<script setup lang="ts">
import { Tally, mergeMissing } from '#shared/finance/currency'
import { todayISO } from '#shared/finance/dates'
import { monthlyEquivalent, upcomingPayments } from '#shared/finance/recurring'
import type { RecurringRule } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'nav.recurring' })
const { t } = useLanguage()
useHead({ title: () => t('nav.recurring') })

const { store, data, currency, accountsById, categoriesById, money, date } = useWorkspace()
const confirm = useConfirm()
const { run } = useAction()

const VIEWS = ['all', 'subscriptions', 'income', 'paused'] as const
const view = ref<(typeof VIEWS)[number]>('all')
const frequency = (rule: RecurringRule) =>
  rule.interval === 1
    ? t(`frequency.${rule.frequency}`)
    : t(`frequency.every.${rule.frequency}`, { count: rule.interval })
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
      todayISO(),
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
    t(active ? 'schedule.resumed' : 'schedule.pausedDone'),
  )

async function remove(rule: RecurringRule) {
  const yes = await confirm.ask({
    title: t('schedule.deleteTitle', { name: rule.name }),
    description: t('schedule.deleteDescription'),
    confirmLabel: t('schedule.deleteConfirm'),
    destructive: true,
  })
  if (yes) {
    await run(() => store.mutate((repo) => repo.deleteRecurring(rule.id)), t('schedule.deleted'))
  }
}

const menu = (rule: RecurringRule) => [
  { label: t('ui.edit'), icon: 'i-lucide-pencil', onSelect: () => edit(rule) },
  {
    label: t('ui.delete'),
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
          :key="option"
          color="neutral"
          :variant="view === option ? 'solid' : 'outline'"
          :aria-pressed="view === option"
          size="sm"
          @click="view = option"
        >
          {{ t(`schedule.${option}`) }}
        </UButton>
      </UFieldGroup>
      <template #actions>
        <UButton icon="i-lucide-plus" @click="edit(null)">{{ t('schedule.new') }}</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="mergeMissing(expenses.missing, income.missing)" :target="currency" />
    <StatStrip
      :items="[
        {
          label: t('schedule.subscriptionsMonthly'),
          value: money(subscriptions.total),
          hint: t('schedule.active', { count: subscriptions.count }),
        },
        {
          label: t('schedule.paymentsMonthly'),
          value: money(expenses.total),
          hint: t('schedule.includesSubscriptions'),
        },
        {
          label: t('schedule.incomeMonthly'),
          value: money(income.total),
          hint: t('schedule.averaged'),
        },
      ]"
    />

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
      <div class="panel overflow-hidden xl:col-span-2">
        <EmptyState
          v-if="!rules.length"
          icon="i-lucide-repeat"
          :title="t('schedule.none')"
          :description="t('schedule.noneHint')"
        >
          <UButton @click="edit(null)">{{ t('schedule.new') }}</UButton>
        </EmptyState>
        <ul v-else class="divide-y divide-muted">
          <li v-for="rule in rules" :key="rule.id" class="flex items-center gap-3 px-4 py-3.5">
            <IconTile
              :icon="categoriesById.get(rule.categoryId ?? '')?.icon ?? 'repeat'"
              :color="categoriesById.get(rule.categoryId ?? '')?.color"
            />
            <!-- On phones the amount sits under the name so that neither is cut short. -->
            <div class="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <div class="min-w-0 flex-1">
                <p
                  class="truncate text-sm font-medium"
                  :class="rule.status === 'paused' ? 'text-muted' : 'text-highlighted'"
                >
                  {{ rule.name }}
                </p>
                <p class="truncate text-xs text-muted">
                  {{ frequency(rule) }} ·
                  {{ accountsById.get(rule.accountId)?.name }}
                </p>
                <p class="truncate text-xs text-muted">
                  <template v-if="rule.status === 'paused'">{{ t('schedule.paused') }}</template>
                  <template v-else-if="rule.nextDate">{{
                    t('schedule.next', { date: date(rule.nextDate) })
                  }}</template>
                  <template v-else>{{ t('schedule.ended') }}</template>
                </p>
              </div>
              <div class="max-sm:flex max-sm:items-baseline max-sm:gap-2 sm:text-right">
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
                    t('schedule.monthlyShort', {
                      amount: money(
                        monthlyEquivalent(rule.amount, rule.frequency, rule.interval),
                        accountsById.get(rule.accountId)?.currency,
                      ),
                    })
                  }}
                </p>
              </div>
            </div>
            <USwitch
              :model-value="rule.status === 'active'"
              :aria-label="t('schedule.activeLabel', { name: rule.name })"
              @update:model-value="setStatus(rule, $event)"
            />
            <UDropdownMenu :items="menu(rule)" :content="{ align: 'end' }">
              <UButton
                icon="i-lucide-ellipsis-vertical"
                color="neutral"
                variant="ghost"
                :aria-label="t('tx.actionsFor', { name: rule.name })"
              />
            </UDropdownMenu>
          </li>
        </ul>
      </div>
      <Panel :title="t('schedule.upcoming')" :description="t('schedule.next30')">
        <UpcomingList :items="upcoming" />
      </Panel>
    </div>
    <p class="text-xs text-muted">{{ t('schedule.footnote') }}</p>
    <LazyRecurringForm
      v-if="open"
      v-model:open="open"
      :rule="editing"
      :subscription="view === 'subscriptions'"
    />
  </div>
</template>
