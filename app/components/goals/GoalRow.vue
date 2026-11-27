<script setup lang="ts">
import { formatMoney } from '#shared/finance/money'
import type { GoalProgress } from '#shared/finance/savings'

defineProps<{ progress: GoalProgress }>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-3">
    <IconTile :icon="progress.goal.icon" :color="progress.goal.color" />
    <div class="min-w-0 flex-1">
      <div class="flex items-baseline justify-between gap-3">
        <p class="truncate text-sm font-medium text-highlighted">{{ progress.goal.name }}</p>
        <p class="figure shrink-0 text-[13px] font-medium">
          {{ Math.floor(progress.ratio * 100) }}%
        </p>
      </div>
      <Meter :ratio="progress.ratio" :label="`${progress.goal.name} progress`" class="mt-1.5" />
      <p class="figure mt-1 truncate text-xs text-muted">
        {{ formatMoney(progress.saved, progress.goal.currency) }} of
        {{ formatMoney(progress.goal.targetAmount, progress.goal.currency) }}
        <span v-if="progress.completed" class="text-positive"> · Complete</span>
      </p>
    </div>
  </div>
</template>
