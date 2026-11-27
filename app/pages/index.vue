<script setup lang="ts">
const { t } = useLanguage()
useSeoMeta({
  title: () => t('landing.seoTitle'),
  ogTitle: 'CashCompass',
  ogDescription: () => t('landing.headline'),
})

const { enterDemo, isDemo } = useAppMode()
const user = useSupabaseUser()

/** Each id has a title and a sentence in the messages. */
const FEATURES = [
  { id: 'accounts', icon: 'i-lucide-wallet' },
  { id: 'transactions', icon: 'i-lucide-arrow-left-right' },
  { id: 'budgets', icon: 'i-lucide-gauge' },
  { id: 'goals', icon: 'i-lucide-target' },
  { id: 'recurring', icon: 'i-lucide-repeat' },
  { id: 'analytics', icon: 'i-lucide-chart-column' },
  { id: 'currencies', icon: 'i-lucide-arrow-right-left' },
  { id: 'themes', icon: 'i-lucide-moon' },
] as const
const QUESTIONS = [1, 2, 3] as const
const PRIVACY = ['p1', 'p2', 'p3', 'p4'] as const
</script>

<template>
  <div class="min-h-dvh bg-default">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-default px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >{{ t('landing.skip') }}</a
    >
    <header class="sticky top-0 z-30 border-b border-default bg-default/92 backdrop-blur-sm">
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <NuxtLink to="/" class="rounded" :aria-label="t('auth.home')">
          <AppLogo class="h-7 max-sm:hidden" />
          <AppLogo compact class="h-7 sm:hidden" />
        </NuxtLink>
        <nav :aria-label="t('landing.pageNav')" class="flex gap-5 text-sm text-toned max-md:hidden">
          <a href="#features" class="rounded hover:text-highlighted">{{ t('landing.features') }}</a>
          <a href="#privacy" class="rounded hover:text-highlighted">{{ t('landing.privacy') }}</a>
        </nav>
        <div class="ms-auto flex items-center gap-1.5">
          <LanguageMenu />
          <ThemeMenu />
          <UButton v-if="user && !isDemo" to="/app">{{ t('landing.openApp') }}</UButton>
          <template v-else>
            <UButton to="/login" color="neutral" variant="ghost">{{ t('landing.signIn') }}</UButton>
            <UButton @click="enterDemo">{{ t('landing.tryDemo') }}</UButton>
          </template>
        </div>
      </div>
    </header>

    <main id="main">
      <section class="mx-auto max-w-6xl px-4 pt-14 pb-10 sm:px-6 sm:pt-20">
        <h1
          class="max-w-2xl text-4xl leading-[1.08] font-semibold tracking-[-0.032em] text-balance text-highlighted sm:text-5xl"
        >
          {{ t('landing.headline') }}
        </h1>
        <p class="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
          {{ t('landing.intro') }}
        </p>
        <div class="mt-8 flex flex-wrap items-center gap-3">
          <UButton size="lg" trailing-icon="i-lucide-arrow-right" @click="enterDemo">{{
            t('landing.explore')
          }}</UButton>
          <UButton size="lg" color="neutral" variant="outline" to="/register">{{
            t('landing.create')
          }}</UButton>
        </div>
        <p class="mt-3 text-[13px] text-muted">
          {{ t('landing.demoNote') }}
        </p>
      </section>

      <section :aria-label="t('landing.preview')" class="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <ClientOnly>
          <div inert>
            <LazyAppPreview />
          </div>
          <template #fallback><USkeleton class="h-[38rem] w-full rounded-xl" /></template>
        </ClientOnly>
      </section>

      <section
        id="features"
        aria-labelledby="features-title"
        class="scroll-mt-16 border-t border-default bg-canvas"
      >
        <div class="mx-auto max-w-6xl px-4 py-18 sm:px-6">
          <h2
            id="features-title"
            class="max-w-md text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl"
          >
            {{ t('landing.featuresTitle') }}
          </h2>
          <ul class="mt-10 grid gap-x-12 md:grid-cols-2">
            <li
              v-for="feature in FEATURES"
              :key="feature.id"
              class="flex gap-4 border-t border-default py-5"
            >
              <UIcon :name="feature.icon" class="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 class="text-[15px] font-semibold text-highlighted">
                  {{ t(`landing.${feature.id}Title`) }}
                </h3>
                <p class="mt-1 text-sm leading-relaxed text-muted">
                  {{ t(`landing.${feature.id}Text`) }}
                </p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="benefits-title" class="border-t border-default">
        <div class="mx-auto grid max-w-6xl gap-10 px-4 py-18 sm:px-6 lg:grid-cols-3">
          <h2 id="benefits-title" class="text-2xl font-semibold tracking-tight text-highlighted">
            {{ t('landing.questions') }}
          </h2>
          <dl class="grid gap-8 sm:grid-cols-3 lg:col-span-2">
            <div v-for="n in QUESTIONS" :key="n">
              <dt class="text-sm font-semibold text-highlighted">{{ t(`landing.q${n}`) }}</dt>
              <dd class="mt-2 text-sm leading-relaxed text-muted">{{ t(`landing.a${n}`) }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section
        id="privacy"
        aria-labelledby="privacy-title"
        class="scroll-mt-16 border-t border-default bg-canvas"
      >
        <div class="mx-auto max-w-6xl px-4 py-18 sm:px-6">
          <h2 id="privacy-title" class="text-2xl font-semibold tracking-tight text-highlighted">
            {{ t('landing.privacyTitle') }}
          </h2>
          <ul
            class="mt-8 grid gap-px overflow-hidden rounded-lg border border-default bg-(--ui-border) sm:grid-cols-2 lg:grid-cols-4"
          >
            <li v-for="id in PRIVACY" :key="id" class="bg-default p-5">
              <h3 class="text-sm font-semibold text-highlighted">{{ t(`landing.${id}`) }}</h3>
              <p class="mt-2 text-[13px] leading-relaxed text-muted">
                {{ t(`landing.${id}Text`) }}
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="start-title" class="border-t border-default">
        <div
          class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-16 sm:px-6"
        >
          <div>
            <h2 id="start-title" class="text-2xl font-semibold tracking-tight text-highlighted">
              {{ t('landing.closing') }}
            </h2>
            <p class="mt-2 text-sm text-muted">
              {{ t('landing.closingText') }}
            </p>
          </div>
          <div class="flex gap-3">
            <UButton size="lg" @click="enterDemo">{{ t('landing.explore') }}</UButton>
            <UButton size="lg" color="neutral" variant="outline" to="/register">{{
              t('landing.create')
            }}</UButton>
          </div>
        </div>
      </section>
    </main>

    <footer class="border-t border-default">
      <div
        class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-muted sm:px-6"
      >
        <AppLogo class="h-6" />
        <nav :aria-label="t('landing.footerNav')" class="flex gap-5">
          <a href="#features" class="rounded hover:text-highlighted">{{ t('landing.features') }}</a>
          <a href="#privacy" class="rounded hover:text-highlighted">{{ t('landing.privacy') }}</a>
          <NuxtLink to="/login" class="rounded hover:text-highlighted">{{
            t('landing.signIn')
          }}</NuxtLink>
        </nav>
        <p>{{ t('landing.disclaimer') }}</p>
      </div>
    </footer>
  </div>
</template>
