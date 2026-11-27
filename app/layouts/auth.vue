<template>
  <div class="flex min-h-dvh flex-col">
    <header class="flex h-16 items-center justify-between px-4 sm:px-8">
      <NuxtLink to="/" class="rounded" aria-label="CashCompass home">
        <AppLogo class="h-7" />
      </NuxtLink>
      <ThemeMenu />
    </header>
    <main class="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">
      <slot />
    </main>
  </div>
</template>
