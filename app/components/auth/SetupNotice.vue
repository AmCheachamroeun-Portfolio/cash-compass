<script setup lang="ts">
const { t } = useLanguage()
const { enterDemo } = useAppMode()
</script>

<template>
  <div role="status" class="mb-5 rounded-md border border-dashed border-accented p-3.5">
    <p class="text-sm font-medium text-highlighted">{{ t('auth.notSetUp') }}</p>
    <p class="mt-1 text-[13px] text-muted">
      {{ t('auth.notSetUpHint') }}
    </p>
    <UButton size="sm" class="mt-3" @click="enterDemo">{{ t('auth.openDemo') }}</UButton>
  </div>
</template>
