<script setup lang="ts">
defineProps<{ icon: string; title: string; description?: string; compact?: boolean }>()
</script>

<template>
  <div class="flex flex-col items-center px-6 text-center" :class="compact ? 'py-6' : 'py-14'">
    <span class="grid size-10 place-items-center rounded-md border border-default text-muted">
      <UIcon :name="icon" class="size-5" />
    </span>
    <p class="mt-3 text-sm font-medium text-highlighted">{{ title }}</p>
    <p v-if="description" class="mt-1 max-w-xs text-[13px] text-muted">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4 flex flex-wrap justify-center gap-2">
      <slot />
    </div>
  </div>
</template>
