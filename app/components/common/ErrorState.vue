<script setup lang="ts">
defineProps<{ message: string }>()
defineEmits<{ retry: [] }>()
const { t } = useLanguage()
const { say } = useErrorText()
</script>

<template>
  <div role="alert">
    <EmptyState
      icon="i-lucide-cloud-off"
      :title="t('state.loadFailed')"
      :description="say(message)"
    >
      <UButton color="neutral" variant="outline" icon="i-lucide-rotate-cw" @click="$emit('retry')">
        {{ t('state.retry') }}
      </UButton>
      <slot />
    </EmptyState>
  </div>
</template>
