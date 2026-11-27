<script setup lang="ts">
import { daysBetween, formatDate, formatMonth, monthOf } from '#shared/finance/dates'
import type { BalancePoint, NetWorth } from '#shared/finance/ledger'
import { formatMoney, subtractMoney } from '#shared/finance/money'
import type { CurrencyCode, DateFormat } from '#shared/types/domain'

/** The headline figure with how it moved over the chosen period. */
const props = withDefaults(
  defineProps<{
    worth: NetWorth
    history: BalancePoint[]
    currency: CurrencyCode
    dateFormat?: DateFormat
    height?: number
  }>(),
  { dateFormat: 'medium', height: 210 },
)
const theme = useChartTheme()
// Long ranges are sampled monthly, so label them by month.
const monthly = computed(() => {
  const [first, second] = props.history
  return !!first && !!second && daysBetween(first.date, second.date) > 8
})
const labels = computed(() =>
  props.history.map((p) =>
    monthly.value
      ? formatMonth(monthOf(p.date), 'MMM yy')
      : formatDate(p.date, props.dateFormat, 'short'),
  ),
)
const option = computed(() =>
  chartOption(
    theme.value,
    props.currency,
    labels.value,
    [
      {
        name: 'Net balance',
        color: theme.value.accent,
        data: props.history.map((p) => p.balance),
        type: 'line',
        area: true,
      },
    ],
    { zeroBased: false },
  ),
)
const change = computed(() => {
  const first = props.history[0]
  const last = props.history.at(-1)
  if (!first || !last || props.history.length < 2) return null
  const delta = subtractMoney(last.balance, first.balance)
  return { delta, up: !delta.startsWith('-'), since: formatDate(first.date, props.dateFormat) }
})
</script>

<template>
  <div class="flex h-full flex-col">
    <p class="text-[13px] text-muted">Net balance today</p>
    <p class="display-figure mt-1 text-4xl font-semibold text-highlighted sm:text-[2.75rem]">
      {{ formatMoney(worth.net, currency) }}
    </p>
    <div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
      <p
        v-if="change"
        class="figure flex items-center gap-1 font-medium"
        :class="change.up ? 'text-positive' : 'text-negative'"
      >
        <UIcon
          :name="change.up ? 'i-lucide-arrow-up-right' : 'i-lucide-arrow-down-right'"
          class="size-4"
        />
        {{ formatMoney(change.delta, currency, { signed: true }) }}
        <span class="font-normal text-muted">since {{ change.since }}</span>
      </p>
      <p class="figure text-muted">
        Assets <span class="text-default">{{ formatMoney(worth.assets, currency) }}</span>
      </p>
      <p class="figure text-muted">
        Owed <span class="text-default">{{ formatMoney(worth.liabilities, currency) }}</span>
      </p>
    </div>
    <ChartFrame
      class="mt-4"
      :option="option"
      :height="height"
      :empty="history.length < 2"
      label="Net balance over the selected period"
      :head="['Date', 'Balance']"
      :rows="history.map((p) => [formatDate(p.date, dateFormat), formatMoney(p.balance, currency)])"
    />
  </div>
</template>
