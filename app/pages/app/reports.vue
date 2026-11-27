<script setup lang="ts">
import { monthOf, monthRange, shiftMonth, todayISO } from '#shared/finance/dates'
import { buildReport, reportLedgerStart } from '#shared/finance/report'
import { buildReportDocument } from '#shared/report/document'
import type { DateRange } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'nav.reports' })

const { t, language } = useLanguage()
useHead({ title: () => t('nav.reports') })

const { store, data } = useWorkspace()
const { isDemo } = useAppMode()
const toast = useToast()
const today = todayISO()
const currentMonth = monthOf(today)
const currentYear = Number(today.slice(0, 4))

type Kind = 'month' | 'year' | 'custom'
const kind = useState<Kind>('report-kind', () => 'month')
// The last complete month is the usual statement.
const month = useState('report-month', () => shiftMonth(currentMonth, -1))
const year = useState('report-year', () => currentYear)
const custom = useState<DateRange>('report-custom', () => ({
  from: monthRange(shiftMonth(currentMonth, -2)).from,
  to: today,
}))
const includeTransactions = useState('report-transactions', () => true)

function chooseKind(next: Kind) {
  kind.value = next
  // A month of entries is readable; a year of them is a long appendix.
  includeTransactions.value = next === 'month'
}
const kindModel = computed({ get: () => kind.value, set: chooseKind })
const kinds = computed(() =>
  (['month', 'year', 'custom'] as const).map((value) => ({
    value,
    label: t(`reportPage.${value}`),
  })),
)

const problem = computed(() => {
  if (kind.value !== 'custom') return ''
  const { from, to } = custom.value
  if (!from || !to) return t('reportPage.incomplete')
  if (from < '1970-01-01') return t('reportPage.early')
  if (from > to) return t('reportPage.reversed')
  return from > today ? t('reportPage.future') : ''
})

const range = computed<DateRange>(() => {
  if (kind.value === 'month') return monthRange(month.value)
  if (kind.value === 'year') return { from: `${year.value}-01-01`, to: `${year.value}-12-31` }
  return problem.value ? monthRange(currentMonth) : custom.value
})

const {
  ready,
  error: historyError,
  retry: loadHistory,
} = useLedgerRange(() => reportLedgerStart(range.value, today))

const report = computed(() => {
  if (problem.value || !ready.value) return null
  return buildReportDocument(
    buildReport(data.value, store.ledger, range.value, today),
    data.value,
    {
      t,
      language: language.value,
      includeTransactions: includeTransactions.value,
      demo: isDemo.value,
    },
  )
})

const building = ref(false)
async function download() {
  if (!report.value || building.value) return
  building.value = true
  try {
    await downloadReportPdf(report.value)
    toast.add({ title: t('reportPage.downloaded'), icon: 'i-lucide-check', color: 'neutral' })
  } catch {
    toast.add({ title: t('reportPage.failed'), icon: 'i-lucide-circle-alert', color: 'error' })
  } finally {
    building.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <div class="flex flex-wrap items-center gap-2">
        <SegmentedControl
          v-model="kindModel"
          :options="kinds"
          :label="t('reportPage.periodType')"
        />
        <MonthStepper v-if="kind === 'month'" v-model="month" :max="currentMonth" />
        <div v-else-if="kind === 'year'" class="flex items-center gap-1">
          <UButton
            icon="i-lucide-chevron-left"
            color="neutral"
            variant="outline"
            :aria-label="t('reportPage.previousYear')"
            :disabled="year <= 1970"
            @click="year -= 1"
          />
          <p class="figure min-w-20 text-center text-sm font-medium text-highlighted">{{ year }}</p>
          <UButton
            icon="i-lucide-chevron-right"
            color="neutral"
            variant="outline"
            :aria-label="t('reportPage.nextYear')"
            :disabled="year >= currentYear"
            @click="year += 1"
          />
        </div>
        <div v-else class="flex flex-wrap items-center gap-2">
          <UInput
            :model-value="custom.from"
            type="date"
            :max="today"
            :aria-label="t('reportPage.from')"
            class="w-38"
            @update:model-value="custom = { ...custom, from: String($event) }"
          />
          <span class="text-muted" aria-hidden="true">–</span>
          <UInput
            :model-value="custom.to"
            type="date"
            :aria-label="t('reportPage.to')"
            class="w-38"
            @update:model-value="custom = { ...custom, to: String($event) }"
          />
        </div>
      </div>
      <template #actions>
        <UCheckbox v-model="includeTransactions" :label="t('reportPage.includeTransactions')" />
        <UButton icon="i-lucide-download" :loading="building" :disabled="!report" @click="download">
          {{ t('reportPage.download') }}
        </UButton>
      </template>
    </PageToolbar>

    <HistoryAlert :message="historyError" @retry="loadHistory" />
    <p v-if="problem" role="alert" class="panel px-5 py-8 text-center text-sm text-muted">
      {{ problem }}
    </p>
    <ReportPreview v-else-if="report" :report="report" />
    <div v-else-if="!historyError" class="panel mx-auto max-w-4xl">
      <LoadingRows :rows="8" />
    </div>
  </div>
</template>
