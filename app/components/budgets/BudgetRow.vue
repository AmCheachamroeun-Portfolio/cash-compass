<script setup lang="ts">
import type { BudgetProgress } from '#shared/finance/budgets'
import type { Category } from '#shared/types/domain'

const props = defineProps<{
  progress: BudgetProgress
  category?: Category | null
  compact?: boolean
}>()
const { t } = useLanguage()
const { money, categoryName } = useWorkspace()
const name = computed(() => categoryName(props.category) ?? t('budget.overall'))
const code = computed(() => props.progress.budget.currency)
const view = computed(() => budgetView(props.progress.status))
const remaining = computed(() => {
  const value = props.progress.remaining
  return value.startsWith('-')
    ? t('budget.over', { amount: money(value.slice(1), code.value) })
    : t('budget.left', { amount: money(value, code.value) })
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
      <!-- The amounts drop below the name when both do not fit, as on a narrow phone. -->
      <div class="flex flex-wrap items-baseline justify-between gap-x-3">
        <p class="max-w-full truncate text-sm font-medium text-highlighted">{{ name }}</p>
        <p class="figure shrink-0 text-[13px] text-muted">
          <span class="font-medium text-highlighted">{{ money(progress.spent, code) }}</span>
          {{ t('budget.of', { amount: money(progress.budget.amount, code) }) }}
        </p>
      </div>
      <Meter
        :ratio="progress.ratio"
        :tone="view.tone"
        :label="t('budget.used', { name })"
        class="mt-2"
      />
      <div class="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 text-xs">
        <p class="flex items-center gap-1 font-medium whitespace-nowrap" :class="view.text">
          <UIcon :name="view.icon" class="size-3.5" />
          {{ t(`budgetStatus.${progress.status}`) }}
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
