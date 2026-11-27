<script setup lang="ts">
defineProps<{ to: string; label: string }>()
</script>

<template>
  <NuxtLink
    :to="to"
    class="shrink-0 rounded text-[13px] font-medium text-primary underline-offset-4 hover:underline"
  >
    {{ label }}
  </NuxtLink>
</template>
