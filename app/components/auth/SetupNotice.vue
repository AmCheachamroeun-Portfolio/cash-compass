<script setup lang="ts">
const { enterDemo } = useAppMode()
</script>

<template>
  <div role="status" class="mb-5 rounded-md border border-dashed border-accented p-3.5">
    <p class="text-sm font-medium text-highlighted">Accounts are not set up yet</p>
    <p class="mt-1 text-[13px] text-muted">
      This installation has no Supabase project configured, so sign-in is unavailable. The demo
      works fully without one.
    </p>
    <UButton size="sm" class="mt-3" @click="enterDemo">Open the demo</UButton>
  </div>
</template>
