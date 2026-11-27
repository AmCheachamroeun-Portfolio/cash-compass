<script setup lang="ts">
defineProps<{
  items: { label: string; value: string; hint?: string; tone?: 'positive' | 'negative' }[]
}>()
</script>

<template>
  <dl
    class="panel grid grid-cols-2 gap-px overflow-hidden bg-(--ui-border) sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]"
  >
    <div
      v-for="item in items"
      :key="item.label"
      class="bg-default px-4 py-3.5 max-sm:last:odd:col-span-2"
    >
      <dt class="text-[13px] text-muted">{{ item.label }}</dt>
      <dd
        class="figure mt-1 truncate text-lg font-semibold text-highlighted"
        :class="{
          'text-positive!': item.tone === 'positive',
          'text-negative!': item.tone === 'negative',
        }"
        :title="item.value"
      >
        {{ item.value }}
      </dd>
      <dd v-if="item.hint" class="mt-0.5 truncate text-xs text-muted" :title="item.hint">
        {{ item.hint }}
      </dd>
    </div>
  </dl>
</template>
