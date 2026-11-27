<script setup lang="ts">
defineProps<{ message: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div role="alert">
    <EmptyState icon="i-lucide-cloud-off" title="This could not be loaded" :description="message">
      <UButton color="neutral" variant="outline" icon="i-lucide-rotate-cw" @click="$emit('retry')">
        Try again
      </UButton>
      <slot />
    </EmptyState>
  </div>
</template>
