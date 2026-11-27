<script setup lang="ts">
import type { CurrencyCode } from '#shared/types/domain'

const props = defineProps<{ currencies: CurrencyCode[]; target: CurrencyCode }>()
const list = computed(() => [...new Set(props.currencies)].join(', '))
</script>

<template>
  <div
    v-if="currencies.length"
    role="status"
    class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-amber-500/40 bg-amber-500/8 px-3.5 py-2.5 text-[13px]"
  >
    <UIcon name="i-lucide-triangle-alert" class="size-4 text-caution" />
    <p class="min-w-0 flex-1">
      Totals leave out {{ list }} amounts because there is no exchange rate to {{ target }}.
    </p>
    <PanelLink to="/app/settings?tab=currencies" label="Add rate" />
  </div>
</template>
