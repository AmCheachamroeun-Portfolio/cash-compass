<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { convert } from '#shared/finance/currency'
import { todayISO } from '#shared/finance/dates'
import { roundMoney } from '#shared/finance/money'
import { transactionSchema } from '#shared/schemas'
import type { TransactionType } from '#shared/types/domain'

const { store, data, accountsById } = useWorkspace()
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

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
]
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
    .map((c) => ({ value: c.id, label: c.name, icon: `i-lucide-${c.icon}` })),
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
  )
  return value && roundMoney(value, target.value!.currency)
})

const title = computed(
  () =>
    ({ create: 'New transaction', edit: 'Edit transaction', duplicate: 'Duplicate transaction' })[
      editor.value.mode
    ],
)

// Validate what will actually be saved.
const payload = computed(() => ({
  ...form,
  description: form.type === 'transfer' && !form.description.trim() ? 'Transfer' : form.description,
  categoryId: form.type === 'transfer' ? null : form.categoryId,
  toAccountId: form.type === 'transfer' ? form.toAccountId : null,
  toAmount: crossCurrency.value ? form.toAmount : null,
}))

function validate() {
  const parsed = transactionSchema.safeParse(payload.value)
  const errors = parsed.success
    ? []
    : parsed.error.issues.map((i) => ({ name: String(i.path[0]), message: i.message }))
  // The schema only compares fields once each is valid; report missing choices at once.
  const require = (name: 'categoryId' | 'toAccountId', message: string) => {
    if (!payload.value[name] && !errors.some((e) => e.name === name)) errors.push({ name, message })
  }
  if (form.type === 'transfer') require('toAccountId', 'Choose a destination account')
  else require('categoryId', 'Choose a category')
  if (crossCurrency.value && !form.toAmount) {
    errors.push({ name: 'toAmount', message: 'Enter the amount received' })
  }
  return errors
}

async function submit() {
  const input = transactionSchema.parse(payload.value)
  const id = editor.value.mode === 'edit' ? editor.value.source!.id : undefined
  const saved = await run(
    () => store.mutate((repo) => repo.saveTransaction(input, id)),
    id ? 'Changes saved' : 'Transaction added',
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
    description="Balances and summaries update when you save."
    :ui="{ content: mobile ? 'max-h-[92dvh]' : 'max-w-md' }"
  >
    <template #body>
      <p v-if="!accountItems.length" class="text-sm text-muted">
        Add an account first.
        <NuxtLink to="/app/accounts" class="text-primary underline" @click="close"
          >Go to accounts</NuxtLink
        >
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
          <legend class="sr-only">Transaction type</legend>
          <div class="grid grid-cols-3 gap-1 rounded-md bg-elevated p-1">
            <label v-for="option in TYPES" :key="option.value" class="cursor-pointer">
              <input
                type="radio"
                name="type"
                class="peer sr-only"
                :value="option.value"
                :checked="form.type === option.value"
                @change="setType(option.value)"
              />
              <span
                class="block rounded py-1.5 text-center text-sm font-medium text-muted transition-colors peer-checked:bg-default peer-checked:text-highlighted peer-checked:shadow-xs peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
              >
                {{ option.label }}
              </span>
            </label>
          </div>
        </fieldset>

        <UFormField label="Amount" name="amount">
          <MoneyInput v-model="form.amount" :currency="source?.currency" large autofocus />
        </UFormField>

        <UFormField :label="form.type === 'transfer' ? 'From account' : 'Account'" name="accountId">
          <USelect v-model="form.accountId" :items="accountItems" placeholder="Choose an account" />
        </UFormField>

        <template v-if="form.type === 'transfer'">
          <UFormField label="To account" name="toAccountId">
            <USelect
              :model-value="form.toAccountId ?? undefined"
              :items="targetItems"
              placeholder="Choose an account"
              @update:model-value="form.toAccountId = $event"
            />
          </UFormField>
          <UFormField
            v-if="crossCurrency"
            :label="`Amount received in ${target!.currency}`"
            name="toAmount"
            :help="estimate ? undefined : 'Enter what actually arrived.'"
          >
            <MoneyInput v-model="form.toAmount" :currency="target!.currency" />
            <button
              v-if="estimate"
              type="button"
              class="mt-1.5 cursor-pointer rounded text-xs text-primary hover:underline"
              @click="form.toAmount = estimate"
            >
              Use {{ estimate }} {{ target!.currency }} at your saved rate
            </button>
          </UFormField>
        </template>
        <UFormField v-else label="Category" name="categoryId">
          <USelect
            :model-value="form.categoryId ?? undefined"
            :items="categoryItems"
            placeholder="Choose a category"
            @update:model-value="form.categoryId = $event"
          />
        </UFormField>

        <div class="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <UFormField label="Description" name="description">
            <UInput
              v-model="form.description"
              :maxlength="120"
              :placeholder="form.type === 'transfer' ? 'Transfer' : 'What was it for?'"
            />
          </UFormField>
          <UFormField label="Date" name="date">
            <UInput v-model="form.date" type="date" />
          </UFormField>
        </div>

        <UFormField label="Notes" name="notes">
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
        <UButton color="neutral" variant="ghost" @click="close">Cancel</UButton>
        <UButton
          type="submit"
          form="transaction-form"
          :loading="pending"
          :disabled="uploading || !accountItems.length"
        >
          {{ editor.mode === 'edit' ? 'Save changes' : 'Add transaction' }}
        </UButton>
      </div>
    </template>
  </USlideover>
</template>
