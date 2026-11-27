<script setup lang="ts">
import { formatMonth, monthOf, shiftMonth, todayISO } from '#shared/finance/dates'

const month = defineModel<string>({ required: true })
const current = monthOf(todayISO())
</script>

<template>
  <div class="flex items-center gap-1">
    <UButton
      icon="i-lucide-chevron-left"
      color="neutral"
      variant="outline"
      aria-label="Previous month"
      @click="month = shiftMonth(month, -1)"
    />
    <p class="min-w-36 text-center text-sm font-medium text-highlighted" aria-live="polite">
      {{ formatMonth(month) }}
    </p>
    <UButton
      icon="i-lucide-chevron-right"
      color="neutral"
      variant="outline"
      aria-label="Next month"
      @click="month = shiftMonth(month, 1)"
    />
    <UButton v-if="month !== current" color="neutral" variant="ghost" @click="month = current">
      Today
    </UButton>
  </div>
</template>
