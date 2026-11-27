<script setup lang="ts">
import { en, km } from '@nuxt/ui/locale'

const { t, language, locale } = useLanguage()
const colorMode = useColorMode()

useHead({
  htmlAttrs: { lang: language },
  titleTemplate: (title) => (title ? `${title} · CashCompass` : 'CashCompass'),
})
useSeoMeta({
  // The browser and installed-app chrome match the page, whichever appearance is chosen.
  themeColor: () => (colorMode.value === 'dark' ? '#0c0f0e' : '#f5f5f2'),
  description: () => t('app.description'),
  ogLocale: () => locale.value.replace('-', '_'),
})
</script>

<template>
  <UApp :locale="language === 'km' ? km : en" :toaster="{ position: 'top-center', duration: 4000 }">
    <NuxtRouteAnnouncer />
    <NuxtLoadingIndicator color="var(--ui-primary)" :height="2" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ConfirmHost />
  </UApp>
</template>
