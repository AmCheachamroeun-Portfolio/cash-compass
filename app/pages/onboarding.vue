<script setup lang="ts">
import { CURRENCIES } from '#shared/finance/constants'
import { monthOf, todayISO } from '#shared/finance/dates'
import { formatMoney } from '#shared/finance/money'
import { assertPrecision } from '#shared/finance/rules'
import { onboardingSchema } from '#shared/schemas'
import type { CurrencyCode } from '#shared/types/domain'

useHead({ title: 'Set up your workspace' })

const store = useFinanceStore()
const signOut = useSignOut()
const { pending, run } = useAction()

const STEPS = ['You', 'First account', 'Budget'] as const
const FIELDS = [['displayName', 'currency'], ['account'], ['monthlyBudget']]
const step = ref(0)
const loading = ref(true)
const loadError = ref('')
const heading = useTemplateRef<HTMLElement>('heading')
const form = reactive({
  displayName: '',
  currency: 'USD' as CurrencyCode,
  account: accountDraft('USD'),
  monthlyBudget: '',
  month: monthOf(todayISO()),
})
// The first account usually shares the reporting currency.
watch(
  () => form.currency,
  (currency) => (form.account.currency = currency),
)
const currencies = CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
const payload = () => ({ ...form, account: accountPayload(form.account) })

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const workspace = await useRepository().getWorkspace()
    if (workspace.profile.onboardedAt) return await navigateTo('/app', { replace: true })
    form.displayName = workspace.profile.displayName
    form.currency = workspace.preferences.currency
  } catch (error) {
    loadError.value = errorMessage(error)
  }
  loading.value = false
}
onMounted(load)

/** Checks only the fields on the current step. */
function validate() {
  const parsed = onboardingSchema.safeParse(payload())
  const errors = parsed.success
    ? []
    : parsed.error.issues
        .filter((i) => FIELDS[step.value]!.includes(String(i.path[0])))
        .map((i) => ({ name: i.path.join('.'), message: i.message }))
  const precision = (name: string, amount: string, currency: CurrencyCode) => {
    if (errors.length || !amount.trim()) return
    try {
      assertPrecision(amount.replace(/[,\s]/g, ''), currency)
    } catch (error) {
      errors.push({ name, message: errorMessage(error) })
    }
  }
  if (step.value === 1)
    precision('account.initialBalance', form.account.balance, form.account.currency)
  if (step.value === 2) precision('monthlyBudget', form.monthlyBudget, form.currency)
  return errors
}

async function next() {
  if (step.value < STEPS.length - 1) {
    step.value += 1
    await nextTick()
    heading.value?.focus()
    return
  }
  await run(async () => {
    await useRepository().completeOnboarding(onboardingSchema.parse(payload()))
    store.reset()
    await navigateTo('/app', { replace: true })
  }, 'Your workspace is ready')
}
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="flex h-16 items-center justify-between px-4 sm:px-8">
      <AppLogo class="h-7" />
      <UButton color="neutral" variant="ghost" @click="run(() => signOut())">Sign out</UButton>
    </header>
    <main class="mx-auto w-full max-w-lg px-4 pt-6 pb-16">
      <div v-if="loading" class="panel"><LoadingRows :rows="4" /></div>
      <div v-else-if="loadError" class="panel">
        <ErrorState :message="loadError" @retry="load" />
      </div>
      <template v-else>
        <ol class="mb-6 grid grid-cols-3 gap-2" aria-label="Setup progress">
          <li
            v-for="(label, i) in STEPS"
            :key="label"
            :aria-current="i === step ? 'step' : undefined"
          >
            <span
              class="block h-1 rounded-full"
              :class="i <= step ? 'bg-primary' : 'bg-accented'"
            />
            <span
              class="mt-1.5 block text-xs"
              :class="i === step ? 'font-medium text-highlighted' : 'text-muted'"
              >{{ label }}</span
            >
          </li>
        </ol>
        <div class="panel p-6 sm:p-7">
          <h1
            ref="heading"
            tabindex="-1"
            class="text-xl font-semibold tracking-tight text-highlighted outline-none"
          >
            {{ ['Set up your workspace', 'Add your first account', 'Plan this month'][step] }}
          </h1>
          <p class="mt-1.5 text-sm text-muted">
            {{
              [
                'Choose how CashCompass addresses you and reports totals.',
                'Where is your money today? You can add more later.',
                'An overall spending limit for the month. You can skip this.',
              ][step]
            }}
          </p>
          <UForm :state="form" :validate="validate" class="mt-6 space-y-4" @submit="next">
            <template v-if="step === 0">
              <UFormField label="Display name" name="displayName">
                <UInput v-model="form.displayName" autocomplete="name" :maxlength="60" autofocus />
              </UFormField>
              <UFormField
                label="Reporting currency"
                name="currency"
                help="Totals and charts are shown in this currency."
              >
                <USelect v-model="form.currency" :items="currencies" />
              </UFormField>
            </template>
            <AccountFields
              v-else-if="step === 1"
              v-model="form.account"
              prefix="account."
              :show-appearance="false"
            />
            <template v-else>
              <UFormField label="Monthly budget" name="monthlyBudget" help="Optional">
                <MoneyInput
                  v-model="form.monthlyBudget"
                  :currency="form.currency"
                  large
                  autofocus
                />
              </UFormField>
              <p class="rounded-md bg-elevated px-3.5 py-3 text-[13px] text-muted">
                {{ form.account.name }} starts with
                <span class="figure font-medium text-highlighted">{{
                  formatMoney(
                    payload().account.initialBalance.replace(/[,\s]/g, '') || '0',
                    form.account.currency,
                  )
                }}</span>. Sixteen common categories are ready for you.
              </p>
            </template>
            <div class="flex justify-between gap-2 pt-2">
              <UButton
                v-if="step > 0"
                color="neutral"
                variant="ghost"
                icon="i-lucide-arrow-left"
                @click="step -= 1"
                >Back</UButton
              >
              <UButton type="submit" class="ms-auto" :loading="pending">
                {{ step < STEPS.length - 1 ? 'Continue' : 'Finish setup' }}
              </UButton>
            </div>
          </UForm>
        </div>
      </template>
    </main>
  </div>
</template>
