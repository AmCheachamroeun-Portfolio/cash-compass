<script setup lang="ts">
import { PERIOD_PRESETS, type PeriodPreset } from '#shared/finance/dates'
import type { DateRange } from '#shared/types/domain'

const { t } = useLanguage()
const preset = defineModel<PeriodPreset>('preset', { required: true })
const custom = defineModel<DateRange>('custom', { required: true })
const items = computed(() =>
  PERIOD_PRESETS.map(({ value }) => ({ value, label: t(`period.${value}`) })),
)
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
      :aria-label="t('ui.period')"
      class="w-44"
    />
    <template v-if="preset === 'custom'">
      <UInput v-model="from" type="date" :aria-label="t('ui.fromDate')" class="w-38" />
      <span class="text-muted" aria-hidden="true">–</span>
      <UInput v-model="to" type="date" :aria-label="t('ui.toDate')" class="w-38" />
    </template>
  </div>
</template>
