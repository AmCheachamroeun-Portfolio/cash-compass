<script setup lang="ts">
import { BUDGET_STATUS_LABELS, type BudgetProgress } from '#shared/finance/budgets'
import { formatMoney } from '#shared/finance/money'
import type { Category } from '#shared/types/domain'

const props = defineProps<{
  progress: BudgetProgress
  category?: Category | null
  compact?: boolean
}>()
const name = computed(() => props.category?.name ?? 'Overall budget')
const code = computed(() => props.progress.budget.currency)
const view = computed(() => budgetView(props.progress.status))
const remaining = computed(() => {
  const value = props.progress.remaining
  return value.startsWith('-')
    ? `${formatMoney(value.slice(1), code.value)} over`
    : `${formatMoney(value, code.value)} left`
})
</script>

<template>
  <div class="flex min-w-0 items-center gap-3">
    <IconTile
      v-if="!compact"
      :icon="category?.icon ?? 'target'"
      :color="category?.color ?? 'pine'"
    />
    <div class="min-w-0 flex-1">
      <div class="flex items-baseline justify-between gap-3">
        <p class="truncate text-sm font-medium text-highlighted">{{ name }}</p>
        <p class="figure shrink-0 text-[13px] text-muted">
          <span class="font-medium text-highlighted">{{ formatMoney(progress.spent, code) }}</span>
          of {{ formatMoney(progress.budget.amount, code) }}
        </p>
      </div>
      <Meter
        :ratio="progress.ratio"
        :tone="view.tone"
        :label="`${name} budget used`"
        class="mt-2"
      />
      <div class="mt-1.5 flex items-center justify-between gap-2 text-xs">
        <p class="flex items-center gap-1 font-medium" :class="view.text">
          <UIcon :name="view.icon" class="size-3.5" />
          {{ BUDGET_STATUS_LABELS[progress.status] }}
          <span class="figure font-normal text-muted"
            >· {{ Math.round(progress.ratio * 100) }}%</span
          >
        </p>
        <p class="figure text-muted">{{ remaining }}</p>
      </div>
    </div>
    <slot />
  </div>
</template>
