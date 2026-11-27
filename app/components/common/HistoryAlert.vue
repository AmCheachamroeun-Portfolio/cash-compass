<script setup lang="ts">
/** Warns that figures on screen are incomplete because older entries did not load. */
defineProps<{ message: string }>()
defineEmits<{ retry: [] }>()
const { t } = useLanguage()
const { say } = useErrorText()
</script>

<template>
  <div
    v-if="message"
    role="alert"
    class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-red-500/40 bg-red-500/8 px-3.5 py-2.5 text-[13px]"
  >
    <UIcon name="i-lucide-cloud-off" class="size-4 text-negative" />
    <p class="min-w-0 flex-1">{{ t('state.historyIncomplete') }} {{ say(message) }}</p>
    <UButton size="xs" color="neutral" variant="outline" @click="$emit('retry')">
      {{ t('state.retry') }}
    </UButton>
  </div>
</template>
