<script setup lang="ts">
useHead({
  titleTemplate: (title) => (title ? `${title} · CashCompass` : 'CashCompass'),
})
useSeoMeta({
  description: 'Navigate your money with confidence. Track accounts, budgets and savings goals.',
})
</script>

<template>
  <UApp :toaster="{ position: 'top-center', duration: 4000 }">
    <NuxtRouteAnnouncer />
    <NuxtLoadingIndicator color="var(--ui-primary)" :height="2" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ConfirmHost />
  </UApp>
</template>
