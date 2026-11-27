<script setup lang="ts">
import { startOfMonth, subMonths } from 'date-fns'
import { budgetProgress } from '#shared/finance/budgets'
import { mergeMissing } from '#shared/finance/currency'
import {
  monthOf,
  monthRange,
  parseDate,
  shiftMonth,
  toISODate,
  todayISO,
} from '#shared/finance/dates'
import { DomainError } from '#shared/finance/errors'
import { categoryTotals } from '#shared/finance/ledger'
import { budgetSchema, type BudgetInput } from '#shared/schemas'
import type { Budget } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'nav.budgets' })
const { t, locale } = useLanguage()
useHead({ title: () => t('nav.budgets') })

const { store, data, currency, categoriesById, categoryName, money, monthName } = useWorkspace()
const { pending, run } = useAction()
const confirm = useConfirm()
const theme = useChartTheme()
const month = useState('budget-month', () => monthOf(todayISO()))

const { error: historyError, retry: loadHistory } = useLedgerRange(() =>
  toISODate(startOfMonth(subMonths(parseDate(`${month.value}-01`), 5))),
)

const progressFor = (budget: Budget) =>
  budgetProgress(budget, store.ledger, data.value.accounts, data.value.rates)
const current = computed(() =>
  data.value.budgets.filter((b) => b.month === month.value).map(progressFor),
)
const overall = computed(() => current.value.find((p) => !p.budget.categoryId))
const categories = computed(() =>
  current.value.filter((p) => p.budget.categoryId).sort((a, b) => b.ratio - a.ratio),
)
const unbudgeted = computed(() => {
  const covered = new Set(categories.value.map((p) => p.budget.categoryId))
  return categoryTotals(
    store.ledger,
    data.value.accounts,
    monthRange(month.value),
    store.reporting,
  ).filter((t) => !covered.has(t.categoryId))
})
const previousCount = computed(
  () => data.value.budgets.filter((b) => b.month === shiftMonth(month.value, -1)).length,
)
const missing = computed(() => mergeMissing(...current.value.map((p) => p.missing)))

const history = computed(() =>
  Array.from({ length: 6 }, (_, i) => shiftMonth(month.value, i - 5)).map((m) => {
    const budget = data.value.budgets.find((b) => b.month === m && !b.categoryId)
    return { month: m, progress: budget ? progressFor(budget) : null }
  }),
)
/** The chart uses one currency; months budgeted in another are listed in the table only. */
const historyOption = computed(() => {
  const code = overall.value?.budget.currency ?? currency.value
  const comparable = history.value.map((h) =>
    h.progress?.budget.currency === code ? h.progress : null,
  )
  return chartOption(
    theme.value,
    code,
    history.value.map((h) => monthName(h.month, 'MMM')),
    [
      {
        name: t('budget.budget'),
        color: theme.value.dark ? '#3d4641' : '#d5d7d1',
        data: comparable.map((p) => p?.budget.amount ?? '0'),
      },
      {
        name: t('budget.spent'),
        color: theme.value.accent,
        data: comparable.map((p) => p?.spent ?? '0'),
      },
    ],
    { locale: locale.value },
  )
})

const open = ref(false)
const editing = ref<Budget | null>(null)
const OVERALL = 'overall'
const form = reactive({
  month: month.value,
  categoryId: null as string | null,
  amount: '',
  currency: currency.value,
})
const categoryChoice = computed({
  get: () => form.categoryId ?? OVERALL,
  set: (value: string) => (form.categoryId = value === OVERALL ? null : value),
})
const categoryItems = computed(() => {
  const taken = new Set(current.value.map((p) => p.budget.categoryId))
  return [
    { value: OVERALL, label: t('budget.overallChoice') },
    ...data.value.categories
      .filter((c) => c.kind === 'expense' && !c.archivedAt)
      .map((c) => ({ value: c.id, label: categoryName(c)! })),
  ].filter((item) => {
    const id = item.value === OVERALL ? null : item.value
    return !taken.has(id) || id === editing.value?.categoryId
  })
})

function edit(budget: Budget | null, categoryId?: string | null) {
  editing.value = budget
  const firstFree =
    categoryId !== undefined
      ? categoryId
      : overall.value
        ? (categoryItems.value.find((i) => i.value !== OVERALL)?.value ?? null)
        : null
  Object.assign(form, {
    month: month.value,
    categoryId: budget ? budget.categoryId : firstFree,
    amount:
      budget?.amount ??
      (!overall.value && !firstFree ? (data.value.preferences.defaultMonthlyBudget ?? '') : ''),
    currency: budget?.currency ?? currency.value,
  })
  open.value = true
}

async function save(input: BudgetInput) {
  const done = await run(() => store.mutate((repo) => repo.saveBudget(input)), t('budget.saved'))
  if (done) open.value = false
}

async function remove(budget: Budget) {
  const yes = await confirm.ask({
    title: t('budget.removeTitle'),
    description: t('budget.removeDescription', { month: monthName(budget.month) }),
    confirmLabel: t('budget.remove'),
    destructive: true,
  })
  if (yes) {
    await run(() => store.mutate((repo) => repo.deleteBudget(budget.id)), t('budget.removed'))
  }
}

const copy = () =>
  run(async () => {
    const count = await store.mutate((repo) =>
      repo.copyBudgets(shiftMonth(month.value, -1), month.value),
    )
    if (!count) throw new DomainError('Every budget from last month is already here.')
  }, t('budget.copied'))

const menu = (budget: Budget) => [
  { label: t('ui.edit'), icon: 'i-lucide-pencil', onSelect: () => edit(budget) },
  {
    label: t('budget.remove'),
    icon: 'i-lucide-trash-2',
    color: 'error' as const,
    onSelect: () => remove(budget),
  },
]
</script>

<template>
  <div class="space-y-4">
    <HistoryAlert :message="historyError" @retry="loadHistory" />
    <PageToolbar>
      <MonthStepper v-model="month" />
      <template #actions>
        <UButton
          v-if="previousCount"
          color="neutral"
          variant="outline"
          icon="i-lucide-copy"
          :loading="pending"
          @click="copy"
          >{{ t('budget.copy') }}</UButton
        >
        <UButton icon="i-lucide-plus" @click="edit(null)">{{ t('budget.new') }}</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="missing" :target="currency" />

    <Panel v-if="overall" :title="t('budget.overall')" :description="t('budget.overallHint')">
      <template #actions>
        <UDropdownMenu :items="menu(overall.budget)" :content="{ align: 'end' }">
          <UButton
            icon="i-lucide-ellipsis"
            color="neutral"
            variant="ghost"
            :aria-label="t('budget.overallActions')"
          />
        </UDropdownMenu>
      </template>
      <p
        class="display-figure text-4xl font-semibold"
        :class="overall.status === 'exceeded' ? 'text-negative' : 'text-highlighted'"
      >
        {{ money(overall.remaining.replace('-', ''), overall.budget.currency) }}
        <span class="text-base font-normal tracking-normal text-muted">{{
          t(overall.status === 'exceeded' ? 'budget.overBudget' : 'budget.remaining')
        }}</span>
      </p>
      <BudgetRow :progress="overall" compact class="mt-4" />
    </Panel>
    <div v-else class="panel">
      <EmptyState
        compact
        icon="i-lucide-gauge"
        :title="t('budget.noOverall', { month: monthName(month) })"
        :description="t(data.preferences.defaultMonthlyBudget ? 'budget.usual' : 'budget.setOne')"
      >
        <UButton color="neutral" variant="outline" @click="edit(null, null)">{{
          t('budget.setOverall')
        }}</UButton>
      </EmptyState>
    </div>

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
      <Panel :title="t('budget.byCategory')" flush class="xl:col-span-2">
        <EmptyState
          v-if="!categories.length"
          compact
          icon="i-lucide-shapes"
          :title="t('budget.noCategories')"
          :description="t('budget.noCategoriesHint')"
        />
        <ul v-else class="divide-y divide-muted border-t border-muted">
          <li v-for="item in categories" :key="item.budget.id" class="px-5 py-3.5">
            <BudgetRow :progress="item" :category="categoriesById.get(item.budget.categoryId!)">
              <UDropdownMenu :items="menu(item.budget)" :content="{ align: 'end' }">
                <UButton
                  icon="i-lucide-ellipsis"
                  color="neutral"
                  variant="ghost"
                  :aria-label="
                    t('budget.actionsFor', {
                      name: categoryName(categoriesById.get(item.budget.categoryId!)),
                    })
                  "
                />
              </UDropdownMenu>
            </BudgetRow>
          </li>
        </ul>
      </Panel>
      <Panel :title="t('budget.without')" :description="t('budget.withoutHint')">
        <p v-if="!unbudgeted.length" class="text-[13px] text-muted">
          {{ t('budget.allCovered') }}
        </p>
        <ul v-else class="divide-y divide-muted">
          <li
            v-for="item in unbudgeted"
            :key="item.categoryId ?? 'none'"
            class="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0"
          >
            <IconTile
              :icon="categoriesById.get(item.categoryId ?? '')?.icon ?? 'shapes'"
              :color="categoriesById.get(item.categoryId ?? '')?.color"
              size="sm"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm text-highlighted">
                {{ categoryName(categoriesById.get(item.categoryId ?? '')) }}
              </p>
              <p class="figure text-xs text-muted">{{ money(item.total) }}</p>
            </div>
            <UButton
              v-if="!categoriesById.get(item.categoryId ?? '')?.archivedAt"
              size="xs"
              color="neutral"
              variant="outline"
              @click="edit(null, item.categoryId)"
              >{{ t('budget.set') }}</UButton
            >
          </li>
        </ul>
      </Panel>
    </div>

    <Panel :title="t('budget.history')" :description="t('budget.historyHint')">
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartFrame
          :option="historyOption"
          :height="230"
          :empty="history.every((h) => !h.progress)"
          :label="t('budget.chartLabel')"
          :head="[t('budget.month'), t('budget.spent'), t('budget.budget')]"
          :rows="
            history.map((h) => [
              monthName(h.month),
              h.progress ? money(h.progress.spent, h.progress.budget.currency) : '—',
              h.progress ? money(h.progress.budget.amount, h.progress.budget.currency) : '—',
            ])
          "
        />
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="text-left text-xs text-muted">
              <tr class="border-b border-default">
                <th class="py-2 font-medium">{{ t('budget.month') }}</th>
                <th class="text-right font-medium">{{ t('budget.spent') }}</th>
                <th class="text-right font-medium">{{ t('budget.budget') }}</th>
                <th class="ps-4 font-medium">{{ t('budget.result') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-muted">
              <tr v-for="row in [...history].reverse()" :key="row.month">
                <th scope="row" class="py-2 text-left font-normal">
                  <button
                    type="button"
                    class="cursor-pointer rounded hover:underline"
                    @click="month = row.month"
                  >
                    {{ monthName(row.month, 'MMM yyyy') }}
                  </button>
                </th>
                <td class="figure text-right">
                  {{ row.progress ? money(row.progress.spent, row.progress.budget.currency) : '—' }}
                </td>
                <td class="figure text-right text-muted">
                  {{
                    row.progress
                      ? money(row.progress.budget.amount, row.progress.budget.currency)
                      : '—'
                  }}
                </td>
                <td
                  class="ps-4 text-xs font-medium"
                  :class="row.progress ? budgetView(row.progress.status).text : 'text-muted'"
                >
                  {{ row.progress ? t(`budgetStatus.${row.progress.status}`) : t('budget.none') }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Panel>

    <FormDialog
      v-model:open="open"
      :title="t(editing ? 'budget.edit' : 'budget.new')"
      :description="monthName(month)"
      :schema="budgetSchema"
      :state="form"
      :submit-label="t('budget.save')"
      :pending="pending"
      @submit="save"
    >
      <UFormField :label="t('budget.appliesTo')" name="categoryId">
        <USelect v-model="categoryChoice" :items="categoryItems" :disabled="!!editing" />
      </UFormField>
      <UFormField :label="t('budget.limit')" name="amount">
        <MoneyInput v-model="form.amount" :currency="form.currency" large autofocus />
      </UFormField>
    </FormDialog>
  </div>
</template>
