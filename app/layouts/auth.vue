<script setup lang="ts">
const { t } = useLanguage()
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="flex h-16 items-center justify-between px-4 sm:px-8">
      <NuxtLink to="/" class="rounded" :aria-label="t('auth.home')">
        <AppLogo class="h-7" />
      </NuxtLink>
      <div class="flex items-center gap-1">
        <LanguageMenu />
        <ThemeMenu />
      </div>
    </header>
    <main class="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">
      <slot />
    </main>
  </div>
</template>
