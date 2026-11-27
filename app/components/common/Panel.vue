<script setup lang="ts">
defineProps<{ title?: string; description?: string; flush?: boolean }>()
const id = useId()
</script>

<template>
  <section class="panel flex min-w-0 flex-col" :aria-labelledby="title ? id : undefined">
    <header v-if="title" class="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
      <div class="min-w-0">
        <h2 :id="id" class="text-sm font-semibold text-highlighted">{{ title }}</h2>
        <p v-if="description" class="mt-0.5 text-[13px] text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2 whitespace-nowrap">
        <slot name="actions" />
      </div>
    </header>
    <div class="min-w-0 flex-1" :class="flush ? '' : ['px-5 pb-5', title ? '' : 'pt-5']">
      <slot />
    </div>
  </section>
</template>
