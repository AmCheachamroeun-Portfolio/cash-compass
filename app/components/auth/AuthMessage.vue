<script setup lang="ts">
defineProps<{ message: string }>()
const { say } = useErrorText()
</script>

<template>
  <p
    v-if="message"
    role="alert"
    class="flex items-start gap-2 rounded-md border border-red-500/35 bg-red-500/8 px-3 py-2.5 text-[13px] text-negative"
  >
    <UIcon name="i-lucide-circle-alert" class="mt-0.5 size-4 shrink-0" />
    {{ say(message) }}
  </p>
</template>
