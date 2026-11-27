<script setup lang="ts">
const route = useRoute()
const { t } = useLanguage()
const store = useFinanceStore()
const { isDemo } = useAppMode()
const demo = useDemoControls()
const editor = useTransactionEditor()
const { run } = useAction()

/** Page titles are message keys. */
const title = computed(() => t(String(route.meta.title ?? 'app.name')))
const profile = computed(() => store.workspace?.profile)
const initials = computed(() =>
  (profile.value?.displayName || profile.value?.email || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join(''),
)

function signOut() {
  const end = useSignOut()
  return run(() => end())
}

const menu = computed(() => [
  [{ label: profile.value?.displayName || t('nav.yourAccount'), type: 'label' as const }],
  [{ label: t('nav.settings'), icon: 'i-lucide-settings', to: '/app/settings' }],
  isDemo.value
    ? [
        { label: t('nav.resetDemo'), icon: 'i-lucide-rotate-ccw', onSelect: demo.reset },
        { label: t('nav.exitDemo'), icon: 'i-lucide-log-out', onSelect: demo.exit },
      ]
    : [{ label: t('nav.signOut'), icon: 'i-lucide-log-out', onSelect: signOut }],
])
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-default bg-canvas/92 backdrop-blur-sm">
    <div class="mx-auto flex h-15 max-w-(--ui-container) items-center gap-2 px-4 sm:px-6">
      <NuxtLink to="/app" class="rounded lg:hidden" :aria-label="t('nav.home')">
        <AppLogo compact class="h-7" />
      </NuxtLink>
      <h1
        class="line-clamp-1 text-[17px] font-semibold tracking-tight text-highlighted max-lg:ms-1 max-sm:line-clamp-2 max-sm:text-[15px] max-sm:leading-tight"
      >
        {{ title }}
      </h1>
      <span
        v-if="isDemo"
        class="ms-1 shrink-0 rounded border border-dashed border-accented px-1.5 py-0.5 text-[11px] font-medium text-muted lg:hidden"
      >
        {{ t('nav.demo') }}
      </span>

      <div class="ms-auto flex items-center gap-1">
        <UButton
          icon="i-lucide-plus"
          class="me-1 max-lg:hidden"
          :disabled="store.status !== 'ready'"
          @click="editor.create()"
        >
          {{ t('nav.addTransaction') }}
          <UKbd value="N" size="sm" class="ms-1 bg-white/15 text-inverted ring-0" />
        </UButton>
        <NotificationCenter />
        <ThemeMenu />
        <UDropdownMenu :items="menu" :content="{ align: 'end' }">
          <UButton color="neutral" variant="ghost" class="p-1" :aria-label="t('nav.accountMenu')">
            <span
              aria-hidden="true"
              class="grid size-6.5 place-items-center rounded-full bg-inverted text-[11px] font-semibold text-inverted"
            >
              {{ initials }}
            </span>
          </UButton>
        </UDropdownMenu>
      </div>
    </div>
  </header>
</template>
