<script setup lang="ts">
import { shiftDays, todayISO } from '#shared/finance/dates'
import {
  buildForecast,
  FORECAST_HORIZONS,
  type ForecastEvent,
  type ForecastHorizon,
} from '#shared/finance/forecast'
import { balanceHistory } from '#shared/finance/ledger'

definePageMeta({ layout: 'app', title: 'nav.forecast' })

const { t, locale } = useLanguage()
useHead({ title: () => t('nav.forecast') })

const { store, data, activeAccounts, accountsById, categoriesById, money, date } = useWorkspace()
const theme = useChartTheme()
const today = todayISO()
const HISTORY_DAYS = 30

const horizon = useState<ForecastHorizon>('forecast-horizon', () => 30)
const horizonModel = computed({
  get: () => String(horizon.value),
  set: (value: string) => (horizon.value = Number(value) as ForecastHorizon),
})
const horizons = computed(() =>
  FORECAST_HORIZONS.map((days) => ({
    value: String(days),
    label: t('forecast.days', { count: days }),
  })),
)
const ALL = 'all'
const selected = useState('forecast-account', () => ALL)
const accountId = computed(() =>
  activeAccounts.value.some((a) => a.id === selected.value) ? selected.value : undefined,
)
const accountItems = computed(() => [
  { value: ALL, label: t('forecast.allAccounts') },
  ...activeAccounts.value.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` })),
])

const forecast = computed(() =>
  buildForecast(data.value, store.ledger, today, horizon.value, accountId.value),
)
const currency = computed(() => forecast.value.currency)
const figure = (value: string, signed = false) => money(value, currency.value, { signed })

const history = computed(() =>
  balanceHistory(
    accountId.value
      ? data.value.accounts.filter((a) => a.id === accountId.value)
      : data.value.accounts,
    // Entries dated later are needed too: the history works back from current balances.
    store.ledger,
    { from: shiftDays(today, -HISTORY_DAYS), to: today },
    { currency: currency.value, rates: data.value.rates },
  ),
)

const series = computed(() => {
  const past = history.value.filter((p) => p.date < today)
  const ahead = forecast.value.points
  const gap = (count: number) => Array.from({ length: count }, () => 'NaN')
  return {
    dates: [...past, ...ahead].map((p) => p.date),
    // Both lines pass through today, so the projection continues from the record.
    recorded: [...past.map((p) => p.balance), ahead[0]!.balance, ...gap(ahead.length - 1)],
    projected: [...gap(past.length), ...ahead.map((p) => p.balance)],
  }
})
const option = computed(() =>
  chartOption(
    theme.value,
    currency.value,
    series.value.dates.map((d) => date(d, 'short')),
    [
      {
        name: t('forecast.recorded'),
        color: theme.value.accent,
        data: series.value.recorded,
        type: 'line',
        area: true,
      },
      {
        name: t('forecast.projection'),
        color: theme.value.expense,
        data: series.value.projected,
        type: 'line',
        dashed: true,
      },
    ],
    { zeroBased: false, locale: locale.value },
  ),
)
const tableRows = computed(() =>
  series.value.dates.map((d, i) => {
    const projected = d > today
    return [
      date(d),
      figure(projected ? series.value.projected[i]! : series.value.recorded[i]!),
      t(projected ? 'forecast.projection' : 'forecast.recorded'),
    ]
  }),
)

const accountName = (id: string | null) => accountsById.value.get(id ?? '')?.name ?? ''
const balanceOn = computed(() => new Map(forecast.value.points.map((p) => [p.date, p.balance])))

const showAll = ref(false)
watch([horizon, selected], () => (showAll.value = false))
const LIMIT = 12
const days = computed(() => {
  const list = showAll.value ? forecast.value.events : forecast.value.events.slice(0, LIMIT)
  const groups = new Map<string, ForecastEvent[]>()
  for (const event of list) groups.set(event.date, [...(groups.get(event.date) ?? []), event])
  return [...groups]
})

const source = (event: ForecastEvent) => {
  if (event.due) return t('forecast.sourceDue')
  if (event.isSubscription) return t('forecast.sourceSubscription')
  return t(event.source === 'scheduled' ? 'forecast.sourceScheduled' : 'forecast.sourceRecorded')
}
const detail = (event: ForecastEvent) =>
  [
    source(event),
    event.toAccountId
      ? t('forecast.transfer', {
          from: accountName(event.accountId),
          to: accountName(event.toAccountId),
        })
      : accountName(event.accountId),
  ].join(' · ')
/** Signed from the point of view of what is being forecast. */
function amount(event: ForecastEvent) {
  if (event.type === 'income') return money(event.amount, event.currency, { signed: true })
  if (event.type === 'expense') return money(`-${event.amount}`, event.currency, { signed: true })
  if (accountId.value && event.toAccountId === accountId.value) {
    const to = accountsById.value.get(event.toAccountId)!.currency
    return money(event.toAmount ?? event.amount, to, { signed: true })
  }
  return accountId.value
    ? money(`-${event.amount}`, event.currency, { signed: true })
    : money(event.amount, event.currency)
}
const category = (event: ForecastEvent) => categoriesById.value.get(event.categoryId ?? '')

const ASSUMPTIONS = [
  'assumptionStart',
  'assumptionSchedules',
  'assumptionTransfers',
  'assumptionSpending',
  'assumptionSavings',
  'assumptionRates',
] as const
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <div class="flex flex-wrap items-center gap-2">
        <SegmentedControl
          v-model="horizonModel"
          :options="horizons"
          :label="t('forecast.horizon')"
        />
        <USelect
          v-model="selected"
          :items="accountItems"
          color="neutral"
          icon="i-lucide-wallet"
          :aria-label="t('forecast.account')"
          class="w-56"
        />
      </div>
    </PageToolbar>

    <MissingRates :currencies="forecast.missing" :target="currency" />
    <ul v-if="forecast.warnings.length" class="space-y-2">
      <li
        v-for="warning in forecast.warnings"
        :key="warning.accountId ?? 'total'"
        class="flex items-start gap-2.5 rounded-md border border-red-500/40 bg-red-500/8 px-3.5 py-2.5 text-[13px]"
      >
        <UIcon name="i-lucide-triangle-alert" class="mt-0.5 size-4 shrink-0 text-negative" />
        <p>
          {{
            t(warning.accountId ? 'forecast.negativeAccount' : 'forecast.negativeTotal', {
              name: accountName(warning.accountId),
              date: date(warning.date),
              amount: money(warning.balance, warning.currency),
            })
          }}
        </p>
      </li>
    </ul>

    <StatStrip
      :items="[
        { label: t('forecast.today'), value: figure(forecast.startBalance) },
        { label: t('forecast.income'), value: figure(forecast.income) },
        { label: t('forecast.expense'), value: figure(forecast.expense) },
        {
          label: t('forecast.net'),
          value: figure(forecast.net, true),
          tone: forecast.net.startsWith('-') ? 'negative' : undefined,
        },
        {
          label: t('forecast.projected'),
          value: figure(forecast.endBalance),
          hint: t('forecast.on', { date: date(forecast.to) }),
          tone: forecast.endBalance.startsWith('-') ? 'negative' : undefined,
        },
        {
          label: t('forecast.lowest'),
          value: figure(forecast.lowest.balance),
          hint: t('forecast.on', { date: date(forecast.lowest.date) }),
          tone: forecast.lowest.balance.startsWith('-') ? 'negative' : undefined,
        },
      ]"
    />

    <Panel
      :title="t('forecast.chartTitle')"
      :description="t('forecast.chartDescription', { count: horizon })"
    >
      <ChartFrame
        :option="option"
        :height="300"
        :label="t('forecast.chartLabel')"
        :head="[t('forecast.date'), t('forecast.balance'), t('forecast.kind')]"
        :rows="tableRows"
      />
      <p class="mt-3 text-xs text-muted">{{ t('forecast.disclaimer') }}</p>
    </Panel>

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
      <Panel
        class="xl:col-span-2"
        :title="t('forecast.events')"
        :description="t('forecast.eventsDescription')"
        flush
      >
        <EmptyState
          v-if="!forecast.events.length"
          compact
          icon="i-lucide-calendar-check"
          :title="t('forecast.empty')"
          :description="t('forecast.emptyHint')"
        >
          <UButton color="neutral" variant="outline" to="/app/recurring">
            {{ t('forecast.newSchedule') }}
          </UButton>
        </EmptyState>
        <template v-else>
          <section v-for="[day, events] in days" :key="day" class="border-t border-muted">
            <header
              class="flex flex-wrap items-baseline justify-between gap-x-3 bg-muted px-5 py-1.5 text-xs"
            >
              <h3 class="font-medium text-highlighted">{{ date(day) }}</h3>
              <p class="figure text-muted">
                {{ t('forecast.endOfDay', { amount: figure(balanceOn.get(day)!) }) }}
              </p>
            </header>
            <ul class="divide-y divide-muted">
              <li
                v-for="event in events"
                :key="event.key"
                class="flex items-center gap-3 px-5 py-2.5"
              >
                <IconTile
                  :icon="category(event)?.icon ?? 'repeat'"
                  :color="category(event)?.color ?? 'stone'"
                  size="sm"
                />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm text-highlighted">{{ event.name }}</p>
                  <p class="truncate text-xs" :class="event.due ? 'text-caution' : 'text-muted'">
                    {{ detail(event) }}
                  </p>
                </div>
                <p
                  class="figure text-sm font-medium whitespace-nowrap"
                  :class="
                    event.type === 'income'
                      ? 'text-positive'
                      : event.type === 'transfer'
                        ? 'text-muted'
                        : 'text-highlighted'
                  "
                >
                  {{ amount(event) }}
                </p>
              </li>
            </ul>
          </section>
          <div v-if="!showAll && forecast.events.length > LIMIT" class="border-t border-muted p-3">
            <UButton color="neutral" variant="ghost" block @click="showAll = true">
              {{ t('forecast.showMore', { count: forecast.events.length }) }}
            </UButton>
          </div>
        </template>
      </Panel>
      <Panel :title="t('forecast.assumptions')">
        <ul class="space-y-2.5 text-[13px] text-toned">
          <li v-for="key in ASSUMPTIONS" :key="key" class="flex gap-2">
            <span class="mt-[0.6em] size-1 shrink-0 rounded-full bg-(--ui-text-dimmed)" />
            <span>{{ t(`forecast.${key}`) }}</span>
          </li>
        </ul>
      </Panel>
    </div>
  </div>
</template>
