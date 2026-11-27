<script setup lang="ts">
const store = useFinanceStore()
const editor = useTransactionEditor()
const colorMode = useColorMode()
const { isDemo } = useAppMode()
const { t } = useLanguage()

onMounted(() => {
  if (store.status === 'idle') store.load()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

// A tab left open overnight records whatever has since fallen due.
function onVisible() {
  if (document.visibilityState === 'visible' && store.status === 'ready') store.recordDuePayments()
}

watch(
  () => store.workspace?.profile,
  (profile) => {
    if (profile && !profile.onboardedAt && !isDemo.value) navigateTo('/onboarding')
  },
)
// A saved theme follows the account onto new devices.
watch(
  () => store.workspace?.preferences.theme,
  (theme) => {
    if (theme && !isDemo.value) colorMode.preference = theme
  },
)

defineShortcuts({
  n: () => {
    if (store.status === 'ready') editor.create()
  },
})
</script>

<template>
  <div class="flex min-h-dvh">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-default px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      {{ t('nav.skip') }}
    </a>
    <AppSidebar />
    <div class="flex min-w-0 flex-1 flex-col">
      <AppHeader />
      <main
        id="main"
        tabindex="-1"
        class="mx-auto w-full max-w-(--ui-container) flex-1 px-4 pt-5 pb-28 outline-none sm:px-6 lg:pb-12"
      >
        <div v-if="store.status === 'error'" class="panel">
          <ErrorState :message="store.error" @retry="store.load()">
            <UButton v-if="!isDemo" color="neutral" variant="ghost" to="/login">{{
              t('nav.signInAgain')
            }}</UButton>
          </ErrorState>
        </div>
        <slot v-else-if="store.workspace && store.workspace.profile.onboardedAt" />
        <div v-else class="space-y-4">
          <USkeleton class="h-9 w-48" />
          <div class="panel"><LoadingRows :rows="7" /></div>
        </div>
      </main>
    </div>
    <MobileTabBar />
    <LazyTransactionForm v-if="store.workspace" />
  </div>
</template>
