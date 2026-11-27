<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { convert, rateOn } from '#shared/finance/currency'
import { todayISO } from '#shared/finance/dates'
import { roundMoney } from '#shared/finance/money'
import { categoryLabel } from '#shared/finance/categories'
import { transactionSchema } from '#shared/schemas'
import type { TransactionType } from '#shared/types/domain'

const { store, data, currency, accountsById, money } = useWorkspace()
const { t } = useLanguage()
const { say } = useErrorText()
const { state: editor, close } = useTransactionEditor()
const { pending, run } = useAction()
const mobile = useMediaQuery('(max-width: 639px)')
const uploading = ref(false)
/** Uploads made while this form is open, discarded unless saved. */
let uploads: string[] = []

const open = computed({
  get: () => editor.value.open,
  set: (value) => {
    if (!value) close()
  },
})

const empty = () => ({
  type: 'expense' as TransactionType,
  accountId: undefined as string | undefined,
  categoryId: undefined as string | undefined | null,
  amount: '',
  date: todayISO(),
  description: '',
  notes: '',
  toAccountId: undefined as string | undefined | null,
  toAmount: '' as string | null,
  receiptPath: null as string | null,
})
const form = reactive(empty())

watch(
  () => editor.value.open,
  (isOpen) => {
    if (!isOpen) {
      uploads.forEach((path) =>
        useRepository()
          .discardReceipt(path)
          .catch(() => {}),
      )
      uploads = []
      return
    }
    const { source, mode, type, accountId } = editor.value
    const usable = data.value.accounts.filter((a) => !a.archivedAt)
    Object.assign(form, empty(), { type, accountId: accountId ?? usable[0]?.id })
    if (editor.value.date) form.date = editor.value.date
    if (source) {
      Object.assign(form, {
        type: source.type,
        accountId: source.accountId,
        categoryId: source.categoryId,
        amount: source.amount,
        // A duplicate is a new entry: today's date and no shared receipt file.
        date: mode === 'duplicate' ? todayISO() : source.date,
        description: source.description,
        notes: source.notes,
        toAccountId: source.toAccountId,
        toAmount: source.toAmount ?? '',
        receiptPath: mode === 'duplicate' ? null : source.receiptPath,
      })
    }
  },
  { immediate: true },
)

const TYPES: TransactionType[] = ['expense', 'income', 'transfer']
function setType(type: TransactionType) {
  if (form.type === type) return
  form.type = type
  form.categoryId = undefined
  form.toAccountId = undefined
  form.toAmount = ''
}

const accountItems = computed(() =>
  data.value.accounts
    .filter(
      (a) =>
        !a.archivedAt ||
        a.id === editor.value.source?.accountId ||
        a.id === editor.value.source?.toAccountId,
    )
    .map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` })),
)
const targetItems = computed(() => accountItems.value.filter((i) => i.value !== form.accountId))
const categoryItems = computed(() =>
  data.value.categories
    .filter((c) => c.kind === form.type && (!c.archivedAt || c.id === form.categoryId))
    .map((c) => ({ value: c.id, label: categoryLabel(c, t), icon: `i-lucide-${c.icon}` })),
)

const source = computed(() => accountsById.value.get(form.accountId ?? ''))
const target = computed(() => accountsById.value.get(form.toAccountId ?? ''))
const crossCurrency = computed(
  () =>
    form.type === 'transfer' &&
    !!source.value &&
    !!target.value &&
    source.value.currency !== target.value.currency,
)
const estimate = computed(() => {
  if (!crossCurrency.value || !/^\d+(\.\d+)?$/.test(form.amount.replace(/,/g, ''))) return null
  const value = convert(
    form.amount.replace(/,/g, ''),
    source.value!.currency,
    target.value!.currency,
    data.value.rates,
    form.date,
  )
  return value && roundMoney(value, target.value!.currency)
})

/** What a foreign-currency entry counts as in reports, and the rate that decides it. */
const counted = computed(() => {
  const from = source.value?.currency
  const amount = form.amount.replace(/,/g, '')
  if (form.type === 'transfer' || !from || from === currency.value) return null
  if (!/^\d+(\.\d+)?$/.test(amount) || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) return null
  const rate = rateOn(from, currency.value, data.value.rates, form.date)
  if (!rate) return t('tx.noRate', { currency: currency.value })
  const value = convert(amount, from, currency.value, data.value.rates, form.date)!
  return t('tx.countsAs', {
    amount: money(roundMoney(value, currency.value)),
    base: rate.base,
    rate: rate.rate,
    quote: rate.quote,
  })
})

const TITLES = { create: 'tx.new', edit: 'tx.editTitle', duplicate: 'tx.duplicateTitle' }
const title = computed(() => t(TITLES[editor.value.mode]))

// Validate what will actually be saved.
const payload = computed(() => ({
  ...form,
  description:
    form.type === 'transfer' && !form.description.trim() ? t('type.transfer') : form.description,
  categoryId: form.type === 'transfer' ? null : form.categoryId,
  toAccountId: form.type === 'transfer' ? form.toAccountId : null,
  toAmount: crossCurrency.value ? form.toAmount : null,
}))

function validate() {
  const parsed = transactionSchema.safeParse(payload.value)
  const errors = parsed.success
    ? []
    : parsed.error.issues.map((i) => ({ name: String(i.path[0]), message: say(i.message) }))
  // The schema only compares fields once each is valid; report missing choices at once.
  const require = (name: 'categoryId' | 'toAccountId', message: string) => {
    if (!payload.value[name] && !errors.some((e) => e.name === name)) {
      errors.push({ name, message: say(message) })
    }
  }
  if (form.type === 'transfer') require('toAccountId', 'Choose a destination account')
  else require('categoryId', 'Choose a category')
  if (crossCurrency.value && !form.toAmount) {
    errors.push({ name: 'toAmount', message: say('Enter the amount received') })
  }
  return errors
}

async function submit() {
  const input = transactionSchema.parse(payload.value)
  const id = editor.value.mode === 'edit' ? editor.value.source!.id : undefined
  const saved = await run(
    () => store.mutate((repo) => repo.saveTransaction(input, id)),
    t(id ? 'tx.saved' : 'tx.added'),
  )
  if (saved) {
    uploads = uploads.filter((path) => path !== input.receiptPath)
    close()
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :side="mobile ? 'bottom' : 'right'"
    :title="title"
    :description="t('tx.formDescription')"
    :ui="{ content: mobile ? 'max-h-[92dvh]' : 'max-w-md' }"
  >
    <template #body>
      <p v-if="!accountItems.length" class="text-sm text-muted">
        {{ t('tx.needAccount') }}
        <NuxtLink to="/app/accounts" class="text-primary underline" @click="close">{{
          t('tx.goToAccounts')
        }}</NuxtLink>
      </p>
      <UForm
        v-else
        id="transaction-form"
        :state="form"
        :validate="validate"
        class="space-y-4"
        @submit="submit"
      >
        <fieldset>
          <legend class="sr-only">{{ t('tx.typeLegend') }}</legend>
          <div class="grid grid-cols-3 gap-1 rounded-md bg-elevated p-1">
            <label v-for="option in TYPES" :key="option" class="cursor-pointer">
              <input
                type="radio"
                name="type"
                class="peer sr-only"
                :value="option"
                :checked="form.type === option"
                @change="setType(option)"
              />
              <span
                class="block rounded py-1.5 text-center text-sm font-medium text-muted transition-colors peer-checked:bg-default peer-checked:text-highlighted peer-checked:shadow-xs peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
              >
                {{ t(`type.${option}`) }}
              </span>
            </label>
          </div>
        </fieldset>

        <UFormField :label="t('tx.amount')" name="amount" :help="counted ?? undefined">
          <MoneyInput v-model="form.amount" :currency="source?.currency" large autofocus />
        </UFormField>

        <UFormField
          :label="t(form.type === 'transfer' ? 'tx.fromAccount' : 'tx.account')"
          name="accountId"
        >
          <USelect
            v-model="form.accountId"
            :items="accountItems"
            :placeholder="t('tx.chooseAccount')"
          />
        </UFormField>

        <template v-if="form.type === 'transfer'">
          <UFormField :label="t('tx.toAccount')" name="toAccountId">
            <USelect
              :model-value="form.toAccountId ?? undefined"
              :items="targetItems"
              :placeholder="t('tx.chooseAccount')"
              @update:model-value="form.toAccountId = $event"
            />
          </UFormField>
          <UFormField
            v-if="crossCurrency"
            :label="t('tx.received', { currency: target!.currency })"
            name="toAmount"
            :help="estimate ? undefined : t('tx.receivedHelp')"
          >
            <MoneyInput v-model="form.toAmount" :currency="target!.currency" />
            <button
              v-if="estimate"
              type="button"
              class="mt-1.5 cursor-pointer rounded text-xs text-primary hover:underline"
              @click="form.toAmount = estimate"
            >
              {{ t('tx.useEstimate', { amount: estimate, currency: target!.currency }) }}
            </button>
          </UFormField>
        </template>
        <UFormField v-else :label="t('tx.category')" name="categoryId">
          <USelect
            :model-value="form.categoryId ?? undefined"
            :items="categoryItems"
            :placeholder="t('tx.chooseCategory')"
            @update:model-value="form.categoryId = $event"
          />
        </UFormField>

        <div class="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <UFormField :label="t('tx.description')" name="description">
            <UInput
              v-model="form.description"
              :maxlength="120"
              :placeholder="t(form.type === 'transfer' ? 'type.transfer' : 'tx.descriptionHint')"
            />
          </UFormField>
          <UFormField :label="t('tx.date')" name="date">
            <UInput v-model="form.date" type="date" />
          </UFormField>
        </div>

        <UFormField :label="t('tx.notes')" name="notes">
          <UTextarea v-model="form.notes" :rows="2" :maxlength="1000" autoresize />
        </UFormField>

        <ReceiptField
          v-model="form.receiptPath"
          @uploaded="uploads.push($event)"
          @busy="uploading = $event"
        />
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="close">{{ t('ui.cancel') }}</UButton>
        <UButton
          type="submit"
          form="transaction-form"
          :loading="pending"
          :disabled="uploading || !accountItems.length"
        >
          {{ t(editor.mode === 'edit' ? 'ui.saveChanges' : 'tx.add') }}
        </UButton>
      </div>
    </template>
  </USlideover>
</template>
