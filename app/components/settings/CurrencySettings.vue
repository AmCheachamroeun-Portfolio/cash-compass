<script setup lang="ts">
import { CURRENCIES } from '#shared/finance/constants'
import { convert } from '#shared/finance/currency'
import { formatMoney } from '#shared/finance/money'
import { rateSchema, type RateInput } from '#shared/schemas'
import type { CurrencyCode, ExchangeRate } from '#shared/types/domain'

const { store, data, currency } = useWorkspace()
const { pending, run } = useAction()
const confirm = useConfirm()

/** Currencies in use that cannot yet be converted into the reporting currency. */
const needed = computed(() => {
  const used = new Set<CurrencyCode>([
    ...data.value.accounts.map((a) => a.currency),
    ...data.value.budgets.map((b) => b.currency),
    ...data.value.goals.map((g) => g.currency),
  ])
  return [...used].filter((code) => !convert('1', code, currency.value, data.value.rates))
})

const open = ref(false)
const form = reactive({ base: 'USD' as CurrencyCode, quote: 'KHR' as CurrencyCode, rate: '' })
const items = CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))

function edit(rate?: ExchangeRate, base?: CurrencyCode) {
  Object.assign(
    form,
    rate
      ? { base: rate.base, quote: rate.quote, rate: rate.rate }
      : {
          base: base ?? (currency.value === 'USD' ? 'KHR' : 'USD'),
          quote: currency.value,
          rate: '',
        },
  )
  open.value = true
}

async function save(input: RateInput) {
  const done = await run(() => store.mutate((repo) => repo.saveRate(input)), 'Exchange rate saved')
  if (done) open.value = false
}

async function remove(rate: ExchangeRate) {
  const yes = await confirm.ask({
    title: `Remove the ${rate.base} / ${rate.quote} rate?`,
    description: 'Amounts that depend on it will be left out of totals until you add it again.',
    confirmLabel: 'Remove',
    destructive: true,
  })
  if (yes) await run(() => store.mutate((repo) => repo.deleteRate(rate.id)), 'Rate removed')
}
</script>

<template>
  <Panel
    title="Exchange rates"
    :description="`Reporting in ${currency}. You enter the rates; they are not fetched automatically.`"
    flush
  >
    <template #actions>
      <UButton size="sm" icon="i-lucide-plus" @click="edit()">Add rate</UButton>
    </template>
    <ul v-if="needed.length" class="border-t border-muted">
      <li
        v-for="code in needed"
        :key="code"
        class="flex items-center gap-3 bg-amber-500/8 px-5 py-2.5"
      >
        <UIcon name="i-lucide-triangle-alert" class="size-4 text-caution" />
        <span class="flex-1 text-[13px]">No rate from {{ code }} to {{ currency }}.</span>
        <UButton size="xs" color="neutral" variant="outline" @click="edit(undefined, code)"
          >Add</UButton
        >
      </li>
    </ul>
    <EmptyState
      v-if="!data.rates.length"
      compact
      icon="i-lucide-arrow-right-left"
      title="No exchange rates"
      description="Needed only if you hold more than one currency."
    />
    <ul v-else class="divide-y divide-muted border-t border-muted">
      <li v-for="rate in data.rates" :key="rate.id" class="flex items-center gap-3 px-5 py-3">
        <p class="figure min-w-0 flex-1 text-sm text-highlighted">
          1 {{ rate.base }} = {{ rate.rate }} {{ rate.quote }}
          <span class="block text-xs text-muted">
            {{ formatMoney('100', rate.base) }} ≈
            {{ formatMoney(convert('100', rate.base, rate.quote, [rate])!.toFixed(2), rate.quote) }}
          </span>
        </p>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="`Edit ${rate.base} to ${rate.quote}`"
          @click="edit(rate)"
        />
        <UButton
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="`Remove ${rate.base} to ${rate.quote}`"
          @click="remove(rate)"
        />
      </li>
    </ul>
    <p class="border-t border-muted px-5 py-3 text-xs text-muted">
      The current rate is applied to past transactions too, so historical totals move when you
      change it.
    </p>

    <FormDialog
      v-model:open="open"
      title="Exchange rate"
      :schema="rateSchema"
      :state="form"
      submit-label="Save rate"
      :pending="pending"
      @submit="save"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField label="From" name="base">
          <USelect v-model="form.base" :items="items" />
        </UFormField>
        <UFormField label="To" name="quote">
          <USelect v-model="form.quote" :items="items" />
        </UFormField>
      </div>
      <UFormField :label="`1 ${form.base} equals`" name="rate">
        <MoneyInput v-model="form.rate" :currency="form.quote" />
      </UFormField>
    </FormDialog>
  </Panel>
</template>
