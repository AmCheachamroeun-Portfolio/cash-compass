<script setup lang="ts">
import { formatMonth, monthOf, shiftMonth, todayISO } from '#shared/finance/dates'

defineProps<{
  /** The latest month that can be chosen, as `yyyy-MM`. */
  max?: string
}>()
const month = defineModel<string>({ required: true })
const current = monthOf(todayISO())
const { t, language } = useLanguage()
</script>

<template>
  <div class="flex items-center gap-1">
    <UButton
      icon="i-lucide-chevron-left"
      color="neutral"
      variant="outline"
      :aria-label="t('date.previousMonth')"
      @click="month = shiftMonth(month, -1)"
    />
    <p class="min-w-36 text-center text-sm font-medium text-highlighted" aria-live="polite">
      {{ formatMonth(month, 'MMMM yyyy', language) }}
    </p>
    <UButton
      icon="i-lucide-chevron-right"
      color="neutral"
      variant="outline"
      :aria-label="t('date.nextMonth')"
      :disabled="!!max && month >= max"
      @click="month = shiftMonth(month, 1)"
    />
    <UButton v-if="month !== current" color="neutral" variant="ghost" @click="month = current">
      {{ t('date.today') }}
    </UButton>
  </div>
</template>
