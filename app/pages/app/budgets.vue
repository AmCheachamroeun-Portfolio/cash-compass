<script setup lang="ts">
import { startOfMonth, subMonths } from 'date-fns'
import { budgetProgress, BUDGET_STATUS_LABELS } from '#shared/finance/budgets'
import { mergeMissing } from '#shared/finance/currency'
import {
  formatMonth,
  monthOf,
  monthRange,
  parseDate,
  shiftMonth,
  toISODate,
  todayISO,
} from '#shared/finance/dates'
import { DomainError } from '#shared/finance/errors'
import { categoryTotals } from '#shared/finance/ledger'
import { formatMoney } from '#shared/finance/money'
import { budgetSchema, type BudgetInput } from '#shared/schemas'
import type { Budget } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'Budgets' })
useHead({ title: 'Budgets' })

const { store, data, currency, categoriesById, money } = useWorkspace()
const { pending, run } = useAction()
const confirm = useConfirm()
const theme = useChartTheme()
const month = useState('budget-month', () => monthOf(todayISO()))

watchEffect(() => {
  store.ensureLedger(toISODate(startOfMonth(subMonths(parseDate(`${month.value}-01`), 5))))
})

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
    history.value.map((h) => formatMonth(h.month, 'MMM')),
    [
      {
        name: 'Budget',
        color: theme.value.dark ? '#3d4641' : '#d5d7d1',
        data: comparable.map((p) => p?.budget.amount ?? '0'),
      },
      { name: 'Spent', color: theme.value.accent, data: comparable.map((p) => p?.spent ?? '0') },
    ],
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
    { value: OVERALL, label: 'Overall (all spending)' },
    ...data.value.categories
      .filter((c) => c.kind === 'expense' && !c.archivedAt)
      .map((c) => ({ value: c.id, label: c.name })),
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
  const done = await run(() => store.mutate((repo) => repo.saveBudget(input)), 'Budget saved')
  if (done) open.value = false
}

async function remove(budget: Budget) {
  const yes = await confirm.ask({
    title: 'Remove budget?',
    description: `The ${formatMonth(budget.month)} limit is removed. Transactions are not affected.`,
    confirmLabel: 'Remove',
    destructive: true,
  })
  if (yes) await run(() => store.mutate((repo) => repo.deleteBudget(budget.id)), 'Budget removed')
}

const copy = () =>
  run(async () => {
    const count = await store.mutate((repo) =>
      repo.copyBudgets(shiftMonth(month.value, -1), month.value),
    )
    if (!count) throw new DomainError('Every budget from last month is already here.')
  }, 'Budgets copied')

const menu = (budget: Budget) => [
  { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => edit(budget) },
  {
    label: 'Remove',
    icon: 'i-lucide-trash-2',
    color: 'error' as const,
    onSelect: () => remove(budget),
  },
]
</script>

<template>
  <div class="space-y-4">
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
          >Copy last month</UButton
        >
        <UButton icon="i-lucide-plus" @click="edit(null)">New budget</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="missing" :target="currency" />

    <Panel
      v-if="overall"
      title="Overall budget"
      description="Every expense in the month counts toward this limit."
    >
      <template #actions>
        <UDropdownMenu :items="menu(overall.budget)" :content="{ align: 'end' }">
          <UButton
            icon="i-lucide-ellipsis"
            color="neutral"
            variant="ghost"
            aria-label="Overall budget actions"
          />
        </UDropdownMenu>
      </template>
      <p
        class="display-figure text-4xl font-semibold"
        :class="overall.status === 'exceeded' ? 'text-negative' : 'text-highlighted'"
      >
        {{ formatMoney(overall.remaining.replace('-', ''), overall.budget.currency) }}
        <span class="text-base font-normal tracking-normal text-muted">{{
          overall.status === 'exceeded' ? 'over budget' : 'remaining'
        }}</span>
      </p>
      <BudgetRow :progress="overall" compact class="mt-4" />
    </Panel>
    <div v-else class="panel">
      <EmptyState
        compact
        icon="i-lucide-gauge"
        :title="`No overall budget for ${formatMonth(month)}`"
        :description="
          data.preferences.defaultMonthlyBudget
            ? 'Start from your usual monthly amount.'
            : 'Set one limit for all spending this month.'
        "
      >
        <UButton color="neutral" variant="outline" @click="edit(null, null)"
          >Set overall budget</UButton
        >
      </EmptyState>
    </div>

    <div class="grid items-start gap-4 xl:grid-cols-3">
      <Panel title="Category budgets" flush class="xl:col-span-2">
        <EmptyState
          v-if="!categories.length"
          compact
          icon="i-lucide-shapes"
          title="No category budgets"
          description="Give the categories that matter their own limit."
        />
        <ul v-else class="divide-y divide-muted border-t border-muted">
          <li v-for="item in categories" :key="item.budget.id" class="px-5 py-3.5">
            <BudgetRow :progress="item" :category="categoriesById.get(item.budget.categoryId!)">
              <UDropdownMenu :items="menu(item.budget)" :content="{ align: 'end' }">
                <UButton
                  icon="i-lucide-ellipsis"
                  color="neutral"
                  variant="ghost"
                  :aria-label="`Actions for ${categoriesById.get(item.budget.categoryId!)?.name} budget`"
                />
              </UDropdownMenu>
            </BudgetRow>
          </li>
        </ul>
      </Panel>
      <Panel title="Without a budget" description="Spending not covered by a category limit">
        <p v-if="!unbudgeted.length" class="text-[13px] text-muted">
          All spending this month has a category budget.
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
                {{ categoriesById.get(item.categoryId ?? '')?.name }}
              </p>
              <p class="figure text-xs text-muted">{{ money(item.total) }}</p>
            </div>
            <UButton
              v-if="!categoriesById.get(item.categoryId ?? '')?.archivedAt"
              size="xs"
              color="neutral"
              variant="outline"
              @click="edit(null, item.categoryId)"
              >Set budget</UButton
            >
          </li>
        </ul>
      </Panel>
    </div>

    <Panel title="Budget history" description="Overall budget compared with spending, six months">
      <div class="grid gap-5 lg:grid-cols-2">
        <ChartFrame
          :option="historyOption"
          :height="230"
          :empty="history.every((h) => !h.progress)"
          label="Overall budget and spending by month"
          :head="['Month', 'Spent', 'Budget']"
          :rows="
            history.map((h) => [
              formatMonth(h.month),
              h.progress ? formatMoney(h.progress.spent, h.progress.budget.currency) : '—',
              h.progress ? formatMoney(h.progress.budget.amount, h.progress.budget.currency) : '—',
            ])
          "
        />
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="text-left text-xs text-muted">
              <tr class="border-b border-default">
                <th class="py-2 font-medium">Month</th>
                <th class="text-right font-medium">Spent</th>
                <th class="text-right font-medium">Budget</th>
                <th class="ps-4 font-medium">Result</th>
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
                    {{ formatMonth(row.month, 'MMM yyyy') }}
                  </button>
                </th>
                <td class="figure text-right">
                  {{
                    row.progress
                      ? formatMoney(row.progress.spent, row.progress.budget.currency)
                      : '—'
                  }}
                </td>
                <td class="figure text-right text-muted">
                  {{
                    row.progress
                      ? formatMoney(row.progress.budget.amount, row.progress.budget.currency)
                      : '—'
                  }}
                </td>
                <td
                  class="ps-4 text-xs font-medium"
                  :class="row.progress ? budgetView(row.progress.status).text : 'text-muted'"
                >
                  {{ row.progress ? BUDGET_STATUS_LABELS[row.progress.status] : 'No budget' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Panel>

    <FormDialog
      v-model:open="open"
      :title="editing ? 'Edit budget' : 'New budget'"
      :description="formatMonth(month)"
      :schema="budgetSchema"
      :state="form"
      submit-label="Save budget"
      :pending="pending"
      @submit="save"
    >
      <UFormField label="Applies to" name="categoryId">
        <USelect v-model="categoryChoice" :items="categoryItems" :disabled="!!editing" />
      </UFormField>
      <UFormField label="Monthly limit" name="amount">
        <MoneyInput v-model="form.amount" :currency="form.currency" large autofocus />
      </UFormField>
    </FormDialog>
  </div>
</template>
