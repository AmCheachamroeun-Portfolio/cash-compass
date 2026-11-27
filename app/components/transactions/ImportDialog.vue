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
const { t } = useLanguage()
const { say } = useErrorText()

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
      ? { rows: [], error: t('importer.tooMany', { count: MAX_IMPORT_ROWS }) }
      : { rows, error: '' }
  } catch (error) {
    return { rows: [], error: say(errorMessage(error)) }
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
    t('importer.done', { count: rows.length }),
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
const orderItems = computed(() =>
  (['iso', 'dmy', 'mdy'] as const).map((value) => ({ value, label: t(`importer.${value}`) })),
)
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('importer.title')"
    :description="t('importer.description')"
    :ui="{ content: 'max-w-2xl' }"
  >
    <template #body>
      <div class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField :label="t('importer.account')" :help="t('importer.accountHelp')">
            <USelect v-model="accountId" :items="accountItems" />
          </UFormField>
          <UFormField :label="t('importer.dateFormat')">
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
            fileName || t('importer.choose')
          }}</span>
          <span class="mt-1 text-xs text-muted">{{ t('importer.columns') }}</span>
          <input type="file" accept=".csv,text/csv" class="sr-only" @change="pick" />
        </label>
        <button
          type="button"
          class="cursor-pointer rounded text-[13px] text-primary hover:underline"
          @click="template"
        >
          {{ t('importer.template') }}
        </button>

        <p v-if="preview.error" role="alert" class="text-sm text-negative">{{ preview.error }}</p>
        <template v-else-if="preview.rows.length">
          <p class="text-sm" aria-live="polite">
            <strong class="font-semibold">{{
              t('importer.ready', { count: ready.length })
            }}</strong>
            · {{ t('importer.problems', { count: invalid.length }) }} ·
            {{ t('importer.duplicates', { count: duplicates.length }) }}
          </p>
          <UCheckbox
            v-if="duplicates.length"
            v-model="includeDuplicates"
            :label="t('importer.includeDuplicates')"
          />
          <div class="max-h-64 overflow-auto rounded-md border border-default">
            <table class="w-full text-[13px]">
              <thead class="sticky top-0 bg-muted text-left text-xs text-muted">
                <tr>
                  <th class="px-3 py-2 font-medium">{{ t('importer.line') }}</th>
                  <th class="px-3 font-medium">{{ t('tx.date') }}</th>
                  <th class="px-3 font-medium">{{ t('tx.description') }}</th>
                  <th class="px-3 text-right font-medium">{{ t('tx.amount') }}</th>
                  <th class="px-3 font-medium">{{ t('importer.status') }}</th>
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
                    {{
                      row.error
                        ? say(row.error)
                        : t(row.duplicate ? 'importer.duplicate' : 'importer.rowReady')
                    }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="preview.rows.length > 100" class="text-xs text-muted">
            {{ t('importer.first') }}
          </p>
        </template>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="open = false">{{
          t('ui.cancel')
        }}</UButton>
        <UButton :disabled="!ready.length" :loading="pending" @click="submit">{{
          ready.length ? t('importer.submit', { count: ready.length }) : t('importer.submitEmpty')
        }}</UButton>
      </div>
    </template>
  </UModal>
</template>
