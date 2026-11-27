<script setup lang="ts">
import type { CurrencyCode } from '#shared/types/domain'

defineProps<{ currency?: CurrencyCode; autofocus?: boolean; large?: boolean }>()
const model = defineModel<string | null>()
</script>

<template>
  <UInput
    :model-value="model ?? ''"
    inputmode="decimal"
    autocomplete="off"
    placeholder="0"
    :autofocus="autofocus"
    :size="large ? 'xl' : 'md'"
    :ui="{ base: ['figure pe-14', large ? 'text-2xl font-semibold' : ''] }"
    @update:model-value="model = String($event)"
  >
    <template v-if="currency" #trailing>
      <span class="text-xs font-medium text-muted">{{ currency }}</span>
    </template>
  </UInput>
</template>
