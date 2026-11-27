<script setup lang="ts">
const { t } = useLanguage()
withDefaults(defineProps<{ rows?: number }>(), { rows: 5 })
</script>

<template>
  <div role="status" :aria-label="t('state.loading')" class="divide-y divide-muted">
    <div v-for="n in rows" :key="n" class="flex items-center gap-3 px-5 py-3.5">
      <USkeleton class="size-8" />
      <div class="flex-1 space-y-1.5">
        <USkeleton class="h-3 w-2/5" />
        <USkeleton class="h-2.5 w-1/4" />
      </div>
      <USkeleton class="h-3 w-16" />
    </div>
  </div>
</template>
