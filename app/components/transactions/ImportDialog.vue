<script setup lang="ts">
import {
  readImport,
  toCsv,
  EXPORT_HEADERS,
  type CsvDateOrder,
  type ImportRow,
} from '#shared/finance/csv'
import { MAX_IMPORT_ROWS } from '#shared/finance/constants'
import { DomainError } from '#shared/finance/errors'
import { todayISO } from '#shared/finance/dates'
import type { Transaction } from '#shared/types/domain'

const open = defineModel<boolean>('open', { required: true })
const { store, data, activeAccounts } = useWorkspace()
const { pending, run } = useAction()

const text = ref('')
const fileName = ref('')
const accountId = ref(activeAccounts.value[0]?.id)
const dateOrder = ref<CsvDateOrder>('iso')
const includeDuplicates = ref(false)
const existing = shallowRef<Transaction[]>([])

async function pick(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  await run(async () => {
    if (file.size > 1_000_000) throw new DomainError('Choose a CSV file smaller than 1 MB.')
    existing.value = await useRepository().exportTransactions({})
    text.value = await file.text()
    fileName.value = file.name
  })
}

const preview = computed<{ rows: ImportRow[]; error: string }>(() => {
  if (!text.value || !accountId.value) return { rows: [], error: '' }
  try {
    const rows = readImport(text.value, {
      accounts: activeAccounts.value,
      categories: data.value.categories.filter((c) => !c.archivedAt),
      defaultAccountId: accountId.value,
      dateOrder: dateOrder.value,
      existing: existing.value,
    })
    return rows.length > MAX_IMPORT_ROWS
      ? { rows: [], error: `Import at most ${MAX_IMPORT_ROWS} rows at a time.` }
      : { rows, error: '' }
  } catch (error) {
    return { rows: [], error: errorMessage(error) }
  }
})
const invalid = computed(() => preview.value.rows.filter((r) => r.error))
const duplicates = computed(() => preview.value.rows.filter((r) => r.duplicate))
const ready = computed(() =>
  preview.value.rows.filter((r) => r.input && (includeDuplicates.value || !r.duplicate)),
)

async function submit() {
  const rows = ready.value.map((r) => r.input!)
  const done = await run(
    () => store.mutate((repo) => repo.importTransactions(rows)),
    `Imported ${rows.length} transaction${rows.length === 1 ? '' : 's'}`,
  )
  if (done) open.value = false
}

function template() {
  const account = activeAccounts.value[0]?.name ?? ''
  downloadFile(
    'cashcompass-import-template.csv',
    toCsv([
      EXPORT_HEADERS,
      [
        todayISO(),
        'expense',
        'Example purchase',
        '12.50',
        '',
        account,
        'Food and dining',
        '',
        '',
        '',
      ],
    ]),
    'text/csv',
  )
}

const accountItems = computed(() =>
  activeAccounts.value.map((a) => ({ value: a.id, label: a.name })),
)
const orderItems = [
  { value: 'iso', label: 'Year-month-day' },
  { value: 'dmy', label: 'Day/month/year' },
  { value: 'mdy', label: 'Month/day/year' },
]
</script>

<template>
  <UModal
    v-model:open="open"
    title="Import transactions"
    description="Add many transactions from a CSV file. Nothing is saved until you confirm."
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #body>
      <div class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField label="Default account" help="Used when a row has no account column.">
            <USelect v-model="accountId" :items="accountItems" />
          </UFormField>
          <UFormField label="Date format in file">
            <USelect v-model="dateOrder" :items="orderItems" />
          </UFormField>
        </div>
        <label
          class="flex cursor-pointer flex-col items-center rounded-md border border-dashed border-accented px-4 py-6 text-center focus-within:ring-2 focus-within:ring-primary hover:bg-muted"
        >
          <UIcon
            :name="pending ? 'i-lucide-loader-circle' : 'i-lucide-file-up'"
            class="size-5 text-muted"
            :class="{ 'animate-spin': pending }"
          />
          <span class="mt-2 text-sm font-medium text-highlighted">{{
            fileName || 'Choose a CSV file'
          }}</span>
          <span class="mt-1 text-xs text-muted"
            >Required columns: date, description, amount. Negative amounts are expenses.</span
          >
          <input type="file" accept=".csv,text/csv" class="sr-only" @change="pick" />
        </label>
        <button
          type="button"
          class="cursor-pointer rounded text-[13px] text-primary hover:underline"
          @click="template"
        >
          Download a template
        </button>

        <p v-if="preview.error" role="alert" class="text-sm text-negative">{{ preview.error }}</p>
        <template v-else-if="preview.rows.length">
          <p class="text-sm" aria-live="polite">
            <strong class="font-semibold">{{ ready.length }}</strong> ready ·
            {{ invalid.length }} with problems · {{ duplicates.length }} possible duplicates
          </p>
          <UCheckbox
            v-if="duplicates.length"
            v-model="includeDuplicates"
            label="Import possible duplicates too"
          />
          <div class="max-h-64 overflow-auto rounded-md border border-default">
            <table class="w-full text-[13px]">
              <thead class="sticky top-0 bg-muted text-left text-xs text-muted">
                <tr>
                  <th class="px-3 py-2 font-medium">Line</th>
                  <th class="px-3 font-medium">Date</th>
                  <th class="px-3 font-medium">Description</th>
                  <th class="px-3 text-right font-medium">Amount</th>
                  <th class="px-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-muted">
                <tr v-for="row in preview.rows.slice(0, 100)" :key="row.line">
                  <td class="figure px-3 py-1.5 text-muted">{{ row.line }}</td>
                  <td class="figure px-3 whitespace-nowrap">{{ row.preview.date }}</td>
                  <td class="max-w-44 truncate px-3">{{ row.preview.description }}</td>
                  <td class="figure px-3 text-right">{{ row.preview.amount }}</td>
                  <td
                    class="px-3"
                    :class="
                      row.error ? 'text-negative' : row.duplicate ? 'text-caution' : 'text-positive'
                    "
                  >
                    {{ row.error ?? (row.duplicate ? 'Duplicate' : 'Ready') }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="preview.rows.length > 100" class="text-xs text-muted">
            Showing the first 100 rows.
          </p>
        </template>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="open = false">Cancel</UButton>
        <UButton :disabled="!ready.length" :loading="pending" @click="submit"
          >Import {{ ready.length || '' }}</UButton
        >
      </div>
    </template>
  </UModal>
</template>
