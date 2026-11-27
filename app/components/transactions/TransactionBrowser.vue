<script setup lang="ts">
import { refDebounced } from '@vueuse/core'
import { exportTransactionsCsv } from '#shared/finance/csv'
import { categoryLabel } from '#shared/finance/categories'
import { todayISO } from '#shared/finance/dates'
import { transactionQuerySchema } from '#shared/schemas'
import type { Page, Transaction, TransactionQuery } from '#shared/types/domain'

/** Search, filters, table and pagination. `accountId` pins it to one account. */
const props = defineProps<{ accountId?: string }>()
const { store, data } = useWorkspace()
const { t } = useLanguage()
const editor = useTransactionEditor()
const { pending: exporting, run } = useAction()
const route = useRoute()

const ALL = 'all'
const blank = () => ({
  type: ALL,
  account: ALL,
  category: ALL,
  min: '',
  max: '',
  from: '',
  to: '',
})
const filters = reactive(blank())
const search = ref('')
const debounced = refDebounced(search, 250)
const sort = ref<TransactionQuery['sort']>('date')
const direction = ref<TransactionQuery['direction']>('desc')
const page = ref(1)
const showFilters = ref(false)
const importing = ref(false)
if (typeof route.query.category === 'string') {
  filters.category = route.query.category
  showFilters.value = true
}

/** Only values that pass validation are applied, so half-typed filters are ignored. */
const criteria = computed(() => {
  const shape = transactionQuerySchema.shape
  const valid = <K extends keyof typeof shape>(key: K, value: string) => {
    if (!value || value === ALL) return undefined
    const parsed = shape[key].safeParse(value)
    return parsed.success ? (parsed.data as string) : undefined
  }
  return {
    search: debounced.value.trim() || undefined,
    type: valid('type', filters.type) as TransactionQuery['type'],
    accountId: props.accountId ?? valid('accountId', filters.account),
    categoryId: valid('categoryId', filters.category),
    minAmount: valid('minAmount', filters.min),
    maxAmount: valid('maxAmount', filters.max),
    from: valid('from', filters.from),
    to: valid('to', filters.to),
    sort: sort.value,
    direction: direction.value,
  }
})
const activeCount = computed(
  () =>
    Object.entries(filters).filter(([key, value]) => key !== 'type' && value && value !== ALL)
      .length,
)
const filtering = computed(
  () => activeCount.value > 0 || filters.type !== ALL || !!debounced.value.trim(),
)

const result = shallowRef<Page<Transaction> | null>(null)
const failure = ref('')
let latest = 0

async function fetchPage() {
  const request = ++latest
  try {
    const next = await useRepository().listTransactions({
      ...criteria.value,
      page: page.value,
      pageSize: 20,
    })
    if (request !== latest) return
    // Deleting the last row of the last page steps back one.
    if (!next.items.length && page.value > 1) {
      page.value -= 1
      return
    }
    result.value = next
    failure.value = ''
  } catch (error) {
    if (request === latest) failure.value = errorMessage(error)
  }
}
watch(criteria, (next, previous) => {
  if (JSON.stringify(next) !== JSON.stringify(previous)) page.value = 1
})
watch([() => JSON.stringify(criteria.value), page, () => store.revision], fetchPage, {
  immediate: true,
})

function toggleSort(column: TransactionQuery['sort']) {
  if (sort.value === column) direction.value = direction.value === 'asc' ? 'desc' : 'asc'
  else {
    sort.value = column
    direction.value = 'desc'
  }
}

function clear() {
  Object.assign(filters, blank())
  search.value = ''
}

const exportCsv = () =>
  run(async () => {
    const rows = await useRepository().exportTransactions(criteria.value)
    downloadFile(
      `cashcompass-transactions-${todayISO()}.csv`,
      exportTransactionsCsv(rows, data.value.accounts, data.value.categories),
      'text/csv',
    )
  }, t('tx.exportReady'))

const typeItems = computed(() => [
  { value: ALL, label: t('tx.allTypes') },
  { value: 'income', label: t('tx.incomeFilter') },
  { value: 'expense', label: t('tx.expenses') },
  { value: 'transfer', label: t('tx.transfers') },
])
const accountItems = computed(() => [
  { value: ALL, label: t('tx.allAccounts') },
  ...data.value.accounts.map((a) => ({ value: a.id, label: a.name })),
])
const categoryItems = computed(() => [
  { value: ALL, label: t('tx.allCategories') },
  ...data.value.categories.map((c) => ({ value: c.id, label: categoryLabel(c, t) })),
])
const sortItems = computed(() => [
  { value: 'date:desc', label: t('tx.newest') },
  { value: 'date:asc', label: t('tx.oldest') },
  { value: 'amount:desc', label: t('tx.largest') },
  { value: 'amount:asc', label: t('tx.smallest') },
])
const sortValue = computed({
  get: () => `${sort.value}:${direction.value}`,
  set: (value: string) => {
    const [column, order] = value.split(':')
    sort.value = column as TransactionQuery['sort']
    direction.value = order as TransactionQuery['direction']
  },
})
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center gap-2">
      <UInput
        v-model="search"
        icon="i-lucide-search"
        :placeholder="t('tx.search')"
        :aria-label="t('tx.searchLabel')"
        class="w-full sm:w-64"
        :maxlength="100"
      />
      <USelect
        v-model="filters.type"
        :items="typeItems"
        color="neutral"
        :aria-label="t('tx.typeFilter')"
        class="w-32 max-sm:flex-1"
      />
      <UButton
        icon="i-lucide-sliders-horizontal"
        color="neutral"
        variant="outline"
        :aria-expanded="showFilters"
        @click="showFilters = !showFilters"
      >
        {{ t('tx.filters')
        }}<span v-if="activeCount" class="figure text-primary">{{ activeCount }}</span>
      </UButton>
      <UButton v-if="filtering" color="neutral" variant="ghost" @click="clear">{{
        t('tx.clear')
      }}</UButton>
      <div class="ms-auto flex items-center gap-2 max-sm:w-full">
        <USelect
          v-model="sortValue"
          :items="sortItems"
          color="neutral"
          :aria-label="t('tx.sortBy')"
          class="w-40 max-sm:flex-1 md:hidden"
        />
        <UButton
          v-if="!accountId"
          icon="i-lucide-upload"
          color="neutral"
          variant="outline"
          :aria-label="t('tx.importCsv')"
          @click="importing = true"
        >
          <span class="max-sm:hidden">{{ t('tx.import') }}</span>
        </UButton>
        <UButton
          icon="i-lucide-download"
          color="neutral"
          variant="outline"
          :aria-label="t('tx.exportCsv')"
          :loading="exporting"
          @click="exportCsv"
        >
          <span class="max-sm:hidden">{{ t('tx.export') }}</span>
        </UButton>
      </div>
    </div>

    <div v-if="showFilters" class="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
      <UFormField v-if="!accountId" :label="t('tx.account')">
        <USelect v-model="filters.account" :items="accountItems" />
      </UFormField>
      <UFormField :label="t('tx.category')">
        <USelect v-model="filters.category" :items="categoryItems" />
      </UFormField>
      <UFormField :label="t('tx.amount')" :help="t('tx.amountHelp')">
        <div class="flex items-center gap-2">
          <UInput
            v-model="filters.min"
            inputmode="decimal"
            :placeholder="t('tx.min')"
            :aria-label="t('tx.minLabel')"
          />
          <UInput
            v-model="filters.max"
            inputmode="decimal"
            :placeholder="t('tx.max')"
            :aria-label="t('tx.maxLabel')"
          />
        </div>
      </UFormField>
      <UFormField :label="t('tx.from')">
        <UInput v-model="filters.from" type="date" />
      </UFormField>
      <UFormField :label="t('tx.to')">
        <UInput v-model="filters.to" type="date" />
      </UFormField>
    </div>

    <div class="panel overflow-hidden">
      <ErrorState v-if="failure" :message="failure" @retry="fetchPage" />
      <LoadingRows v-else-if="!result" :rows="8" />
      <EmptyState
        v-else-if="!result.items.length && filtering"
        icon="i-lucide-search-x"
        :title="t('tx.noMatch')"
        :description="t('tx.noMatchHint')"
      >
        <UButton color="neutral" variant="outline" @click="clear">{{
          t('tx.clearFilters')
        }}</UButton>
      </EmptyState>
      <EmptyState
        v-else-if="!result.items.length"
        icon="i-lucide-receipt"
        :title="t('tx.none')"
        :description="t('tx.noneHint')"
      >
        <UButton icon="i-lucide-plus" @click="editor.create({ accountId })">{{
          t('tx.add')
        }}</UButton>
      </EmptyState>
      <template v-else>
        <TransactionTable
          :items="result.items"
          :perspective="accountId"
          :sort="sort"
          :direction="direction"
          @sort="toggleSort"
        />
        <footer
          class="flex flex-wrap items-center justify-between gap-3 border-t border-default px-4 py-3"
        >
          <p class="figure text-[13px] text-muted" aria-live="polite">
            {{
              t('tx.range', {
                from: (result.page - 1) * result.pageSize + 1,
                to: (result.page - 1) * result.pageSize + result.items.length,
                total: result.total,
              })
            }}
          </p>
          <UPagination
            v-if="result.total > result.pageSize"
            v-model:page="page"
            :total="result.total"
            :items-per-page="result.pageSize"
            :sibling-count="1"
            show-edges
            size="sm"
            color="neutral"
            active-color="primary"
          />
        </footer>
      </template>
    </div>
    <LazyImportDialog v-if="importing" v-model:open="importing" />
  </div>
</template>
