<script setup lang="ts">
import { CURRENCIES } from '#shared/finance/constants'
import { convert, pairKey, rateOn } from '#shared/finance/currency'
import { todayISO } from '#shared/finance/dates'
import { rateSchema, type RateInput } from '#shared/schemas'
import type { CurrencyCode, ExchangeRate } from '#shared/types/domain'

const { t } = useLanguage()
const { store, data, currency, date } = useWorkspace()
const { pending, run } = useAction()
const confirm = useConfirm()
const today = todayISO()

/** Currencies in use that cannot be converted into the reporting currency today. */
const needed = computed(() => {
  const used = new Set<CurrencyCode>([
    ...data.value.accounts.map((a) => a.currency),
    ...data.value.budgets.map((b) => b.currency),
    ...data.value.goals.map((g) => g.currency),
  ])
  return [...used].filter((code) => !convert('1', code, currency.value, data.value.rates, today))
})

/** One row per currency pair: the rate in force today, then the full history. */
const pairs = computed(() => {
  const groups = new Map<string, ExchangeRate[]>()
  for (const rate of data.value.rates) {
    const key = pairKey(rate)
    groups.set(key, [...(groups.get(key) ?? []), rate])
  }
  return [...groups.entries()]
    .map(([key, records]) => {
      // Newest first; the opening rate last.
      const history = [...records].sort((a, b) =>
        (b.effectiveDate ?? '').localeCompare(a.effectiveDate ?? ''),
      )
      const { base, quote } = history[0]!
      const current = rateOn(base, quote, history, today)
      const earliest = history.at(-1)!.effectiveDate
      return { key, history, current, shown: current ?? history.at(-1)!, earliest }
    })
    .sort((a, b) => a.key.localeCompare(b.key))
})
const expanded = ref(new Set<string>())
function toggle(key: string) {
  const next = new Set(expanded.value)
  if (!next.delete(key)) next.add(key)
  expanded.value = next
}

const since = (rate: ExchangeRate) => {
  if (!rate.effectiveDate) return t('rates.opening')
  return t(rate.effectiveDate > today ? 'rates.starts' : 'rates.since', {
    date: date(rate.effectiveDate),
  })
}
const sentence = (rate: ExchangeRate) => `1 ${rate.base} = ${rate.rate} ${rate.quote}`

const open = ref(false)
const editing = ref<ExchangeRate | null>(null)
const form = reactive({
  base: 'USD' as CurrencyCode,
  quote: 'KHR' as CurrencyCode,
  rate: '',
  effectiveDate: '',
})
const items = computed(() =>
  CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${t(`currencyName.${c.code}`)}` })),
)
const hasPair = computed(() => data.value.rates.some((r) => pairKey(r) === pairKey(form)))

/** A first rate covers everything; later ones start today unless another date is chosen. */
const suggestedDate = () => (hasPair.value ? today : '')

function edit(rate: ExchangeRate) {
  editing.value = rate
  Object.assign(form, { ...rate, effectiveDate: rate.effectiveDate ?? '' })
  open.value = true
}

function add(base?: CurrencyCode, quote: CurrencyCode = currency.value) {
  editing.value = null
  form.base = base ?? (currency.value === 'USD' ? 'KHR' : 'USD')
  form.quote = quote
  form.rate = ''
  form.effectiveDate = suggestedDate()
  open.value = true
}
watch(
  () => pairKey(form),
  () => {
    if (!editing.value) form.effectiveDate = suggestedDate()
  },
)

async function save(input: RateInput) {
  const id = editing.value?.id
  const done = await run(() => store.mutate((repo) => repo.saveRate(input, id)), t('rates.saved'))
  if (done) open.value = false
}

async function remove(rate: ExchangeRate) {
  const yes = await confirm.ask({
    title: t('rates.removeTitle', { base: rate.base, quote: rate.quote }),
    description: t('rates.removeHint', { rate: sentence(rate), since: since(rate) }),
    confirmLabel: t('rates.remove'),
    destructive: true,
  })
  if (yes) await run(() => store.mutate((repo) => repo.deleteRate(rate.id)), t('rates.removed'))
}
</script>

<template>
  <Panel :title="t('rates.title')" :description="t('rates.description', { currency })" flush>
    <template #actions>
      <UButton size="sm" icon="i-lucide-plus" @click="add()">{{ t('rates.add') }}</UButton>
    </template>
    <ul v-if="needed.length" class="border-t border-muted">
      <li
        v-for="code in needed"
        :key="code"
        class="flex items-center gap-3 bg-amber-500/8 px-5 py-2.5"
      >
        <UIcon name="i-lucide-triangle-alert" class="size-4 text-caution" />
        <span class="flex-1 text-[13px]">{{
          t('rates.missing', { from: code, to: currency })
        }}</span>
        <UButton size="xs" color="neutral" variant="outline" @click="add(code)">{{
          t('rates.addShort')
        }}</UButton>
      </li>
    </ul>
    <EmptyState
      v-if="!pairs.length"
      compact
      icon="i-lucide-arrow-right-left"
      :title="t('rates.none')"
      :description="t('rates.noneHint')"
    />
    <ul v-else class="divide-y divide-muted border-t border-muted">
      <li v-for="pair in pairs" :key="pair.key">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <p class="figure min-w-0 flex-1 text-sm text-highlighted">
            {{ sentence(pair.shown) }}
            <span class="block text-xs text-muted">
              {{ since(pair.shown) }}
              <template v-if="pair.earliest">
                · {{ t('rates.nothingBefore', { date: date(pair.earliest) }) }}
              </template>
            </span>
          </p>
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            :aria-label="t('rates.newFor', { base: pair.shown.base, quote: pair.shown.quote })"
            @click="add(pair.shown.base, pair.shown.quote)"
          >
            {{ t('rates.new') }}
          </UButton>
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            :trailing-icon="
              expanded.has(pair.key) ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'
            "
            :aria-expanded="expanded.has(pair.key)"
            @click="toggle(pair.key)"
          >
            {{ t('rates.history', { count: pair.history.length }) }}
          </UButton>
        </div>
        <ul v-if="expanded.has(pair.key)" class="border-t border-muted bg-elevated/40">
          <li
            v-for="rate in pair.history"
            :key="rate.id"
            class="flex items-center gap-3 py-1.5 ps-8 pe-5"
          >
            <p class="min-w-0 flex-1 text-[13px]">
              <span class="text-muted">
                {{ rate.effectiveDate ? date(rate.effectiveDate) : t('rates.opening') }}
              </span>
              <span class="figure ms-3 text-highlighted">{{ sentence(rate) }}</span>
              <span v-if="rate.id === pair.current?.id" class="ms-2 text-xs text-primary">
                {{ t('rates.inUse') }}
              </span>
            </p>
            <UButton
              icon="i-lucide-pencil"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="t('rates.correctRate', { rate: sentence(rate) })"
              @click="edit(rate)"
            />
            <UButton
              icon="i-lucide-trash-2"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="t('rates.removeRate', { rate: sentence(rate) })"
              @click="remove(rate)"
            />
          </li>
        </ul>
      </li>
    </ul>
    <p class="border-t border-muted px-5 py-3 text-xs text-muted">
      {{ t('rates.footnote') }}
    </p>

    <FormDialog
      v-model:open="open"
      :title="t(editing ? 'rates.correctTitle' : 'rates.newTitle')"
      :description="editing ? t('rates.correctHint') : undefined"
      :schema="rateSchema"
      :state="form"
      :submit-label="t('rates.save')"
      :pending="pending"
      @submit="save"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField :label="t('rates.from')" name="base">
          <USelect v-model="form.base" :items="items" />
        </UFormField>
        <UFormField :label="t('rates.to')" name="quote">
          <USelect v-model="form.quote" :items="items" />
        </UFormField>
      </div>
      <UFormField :label="t('rates.equals', { currency: form.base })" name="rate">
        <MoneyInput v-model="form.rate" :currency="form.quote" />
      </UFormField>
      <UFormField
        :label="t('rates.appliesFrom')"
        name="effectiveDate"
        :help="t('rates.appliesFromHint')"
      >
        <UInput v-model="form.effectiveDate" type="date" class="w-full sm:w-48" />
      </UFormField>
    </FormDialog>
  </Panel>
</template>
