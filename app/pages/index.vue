<script setup lang="ts">
useSeoMeta({
  title: 'Personal finance, clearly',
  ogTitle: 'CashCompass',
  ogDescription: 'Navigate your money with confidence.',
})

const { enterDemo, isDemo } = useAppMode()
const user = useSupabaseUser()

const FEATURES = [
  {
    icon: 'i-lucide-wallet',
    title: 'Every account in one place',
    text: 'Cash, bank, savings, cards and wallets, with assets and debts kept apart and balances worked out from your records.',
  },
  {
    icon: 'i-lucide-arrow-left-right',
    title: 'Transactions that add up',
    text: 'Income, expenses and transfers, with search, filters, receipts and CSV import and export.',
  },
  {
    icon: 'i-lucide-gauge',
    title: 'Budgets you can act on',
    text: 'Set an overall limit and category limits each month, and see which are on track, close or over.',
  },
  {
    icon: 'i-lucide-target',
    title: 'Savings goals',
    text: 'Set money aside for what matters and see how much to save each month to arrive on time.',
  },
  {
    icon: 'i-lucide-repeat',
    title: 'Recurring payments',
    text: 'Rent, salary and subscriptions are recorded when due, with the monthly cost of what you subscribe to.',
  },
  {
    icon: 'i-lucide-chart-column',
    title: 'Analytics and insights',
    text: 'Compare months, follow cash flow and balance history, and read plain observations drawn from your data.',
  },
  {
    icon: 'i-lucide-arrow-right-left',
    title: 'Seven currencies',
    text: 'USD, KHR, EUR, GBP, JPY, THB and SGD, converted with rates you set. Anything unconvertible is pointed out.',
  },
  {
    icon: 'i-lucide-moon',
    title: 'Comfortable anywhere',
    text: 'Light and dark themes, keyboard friendly, and a layout designed for phones as well as desks.',
  },
] as const

const PRIVACY = [
  {
    title: 'Private by design',
    text: 'Row-level security in the database limits each signed-in person to their own records.',
  },
  {
    title: 'No bank connection',
    text: 'CashCompass never asks for bank logins or card numbers. You decide what to record.',
  },
  {
    title: 'Protected receipts',
    text: 'Receipt files live in private storage and are opened through short-lived links.',
  },
  {
    title: 'Yours to take or remove',
    text: 'Export your records as CSV or JSON, or permanently delete your account.',
  },
]
</script>

<template>
  <div class="min-h-dvh bg-default">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-default px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >Skip to content</a
    >
    <header class="sticky top-0 z-30 border-b border-default bg-default/92 backdrop-blur-sm">
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <NuxtLink to="/" class="rounded" aria-label="CashCompass home">
          <AppLogo class="h-7 max-sm:hidden" />
          <AppLogo compact class="h-7 sm:hidden" />
        </NuxtLink>
        <nav aria-label="Page" class="flex gap-5 text-sm text-toned max-md:hidden">
          <a href="#features" class="rounded hover:text-highlighted">Features</a>
          <a href="#privacy" class="rounded hover:text-highlighted">Privacy</a>
        </nav>
        <div class="ms-auto flex items-center gap-1.5">
          <ThemeMenu />
          <UButton v-if="user && !isDemo" to="/app">Open app</UButton>
          <template v-else>
            <UButton to="/login" color="neutral" variant="ghost">Sign in</UButton>
            <UButton @click="enterDemo">Try the demo</UButton>
          </template>
        </div>
      </div>
    </header>

    <main id="main">
      <section class="mx-auto max-w-6xl px-4 pt-14 pb-10 sm:px-6 sm:pt-20">
        <h1
          class="max-w-2xl text-4xl leading-[1.08] font-semibold tracking-[-0.032em] text-balance text-highlighted sm:text-5xl"
        >
          Navigate your money with confidence.
        </h1>
        <p class="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
          CashCompass brings your accounts, spending, budgets and savings goals into one calm view,
          so you know where you stand and what is coming next.
        </p>
        <div class="mt-8 flex flex-wrap items-center gap-3">
          <UButton size="lg" trailing-icon="i-lucide-arrow-right" @click="enterDemo"
            >Explore the demo</UButton
          >
          <UButton size="lg" color="neutral" variant="outline" to="/register"
            >Create account</UButton
          >
        </div>
        <p class="mt-3 text-[13px] text-muted">
          The demo needs no sign-up. It runs on sample data saved in your browser.
        </p>
      </section>

      <section aria-label="Product preview" class="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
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
            The whole picture, without the spreadsheet upkeep.
          </h2>
          <dl class="mt-10 grid gap-x-12 md:grid-cols-2">
            <div
              v-for="feature in FEATURES"
              :key="feature.title"
              class="flex gap-4 border-t border-default py-5"
            >
              <UIcon :name="feature.icon" class="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <dt class="text-[15px] font-semibold text-highlighted">{{ feature.title }}</dt>
                <dd class="mt-1 text-sm leading-relaxed text-muted">{{ feature.text }}</dd>
              </div>
            </div>
          </dl>
        </div>
      </section>

      <section aria-labelledby="benefits-title" class="border-t border-default">
        <div class="mx-auto grid max-w-6xl gap-10 px-4 py-18 sm:px-6 lg:grid-cols-3">
          <h2 id="benefits-title" class="text-2xl font-semibold tracking-tight text-highlighted">
            Answers to everyday questions
          </h2>
          <dl class="grid gap-8 sm:grid-cols-3 lg:col-span-2">
            <div>
              <dt class="text-sm font-semibold text-highlighted">What can I still spend?</dt>
              <dd class="mt-2 text-sm leading-relaxed text-muted">
                Each budget shows what is left this month, based on the expenses you have actually
                recorded.
              </dd>
            </div>
            <div>
              <dt class="text-sm font-semibold text-highlighted">Where did it go?</dt>
              <dd class="mt-2 text-sm leading-relaxed text-muted">
                Category breakdowns and month-over-month changes make shifts in spending easy to
                spot.
              </dd>
            </div>
            <div>
              <dt class="text-sm font-semibold text-highlighted">What is due soon?</dt>
              <dd class="mt-2 text-sm leading-relaxed text-muted">
                Upcoming bills and subscriptions for the next thirty days sit beside your balance.
              </dd>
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
            Privacy and security
          </h2>
          <ul
            class="mt-8 grid gap-px overflow-hidden rounded-lg border border-default bg-(--ui-border) sm:grid-cols-2 lg:grid-cols-4"
          >
            <li v-for="item in PRIVACY" :key="item.title" class="bg-default p-5">
              <h3 class="text-sm font-semibold text-highlighted">{{ item.title }}</h3>
              <p class="mt-2 text-[13px] leading-relaxed text-muted">{{ item.text }}</p>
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
              See it with sample data first.
            </h2>
            <p class="mt-2 text-sm text-muted">
              Add, edit and delete anything. Reset whenever you like.
            </p>
          </div>
          <div class="flex gap-3">
            <UButton size="lg" @click="enterDemo">Explore the demo</UButton>
            <UButton size="lg" color="neutral" variant="outline" to="/register"
              >Create account</UButton
            >
          </div>
        </div>
      </section>
    </main>

    <footer class="border-t border-default">
      <div
        class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-muted sm:px-6"
      >
        <AppLogo class="h-6" />
        <nav aria-label="Footer" class="flex gap-5">
          <a href="#features" class="rounded hover:text-highlighted">Features</a>
          <a href="#privacy" class="rounded hover:text-highlighted">Privacy</a>
          <NuxtLink to="/login" class="rounded hover:text-highlighted">Sign in</NuxtLink>
        </nav>
        <p>A portfolio project. Not financial advice.</p>
      </div>
    </footer>
  </div>
</template>
