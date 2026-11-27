<script setup lang="ts">
import { PERIOD_PRESETS, type PeriodPreset } from '#shared/finance/dates'
import type { DateRange } from '#shared/types/domain'

const preset = defineModel<PeriodPreset>('preset', { required: true })
const custom = defineModel<DateRange>('custom', { required: true })
const items = [...PERIOD_PRESETS]
const field = (key: keyof DateRange) =>
  computed({
    get: () => custom.value[key],
    set: (value: string) => (custom.value = { ...custom.value, [key]: value }),
  })
const from = field('from')
const to = field('to')
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <USelect
      v-model="preset"
      :items="items"
      icon="i-lucide-calendar"
      color="neutral"
      aria-label="Period"
      class="w-44"
    />
    <template v-if="preset === 'custom'">
      <UInput v-model="from" type="date" aria-label="From date" class="w-38" />
      <span class="text-muted" aria-hidden="true">–</span>
      <UInput v-model="to" type="date" aria-label="To date" class="w-38" />
    </template>
  </div>
</template>
