<script setup lang="ts">
defineProps<{ title: string; description?: string }>()
</script>

<template>
  <div class="w-full max-w-sm">
    <div class="panel p-6 sm:p-7">
      <h1 class="text-xl font-semibold tracking-tight text-highlighted">{{ title }}</h1>
      <p v-if="description" class="mt-1.5 text-sm text-muted">{{ description }}</p>
      <div class="mt-6"><slot /></div>
    </div>
    <div v-if="$slots.footer" class="mt-4 text-center text-sm text-muted">
      <slot name="footer" />
    </div>
  </div>
</template>
