<script setup lang="ts">
import { exportTransactionsCsv } from '#shared/finance/csv'
import { todayISO } from '#shared/finance/dates'

const { data } = useWorkspace()
const { isDemo } = useAppMode()
const demo = useDemoControls()
const csv = useAction()
const json = useAction()

const exportCsv = () =>
  csv.run(async () => {
    const transactions = await useRepository().exportTransactions({})
    downloadFile(
      `cashcompass-transactions-${todayISO()}.csv`,
      exportTransactionsCsv(transactions, data.value.accounts, data.value.categories),
      'text/csv',
    )
  }, 'Transactions exported')

const exportJson = () =>
  json.run(async () => {
    const transactions = await useRepository().exportTransactions({})
    downloadFile(
      `cashcompass-export-${todayISO()}.json`,
      JSON.stringify(
        { exportedAt: new Date().toISOString(), demo: isDemo.value, ...data.value, transactions },
        null,
        2,
      ),
      'application/json',
    )
  }, 'Data exported')
</script>

<template>
  <div class="space-y-4">
    <Panel
      title="Export your data"
      description="Files are created on this device. Receipt files are not included."
    >
      <div class="divide-y divide-muted">
        <div class="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <p class="text-sm font-medium text-highlighted">Transactions (CSV)</p>
            <p class="text-[13px] text-muted">For spreadsheets. Can be imported again.</p>
          </div>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-download"
            :loading="csv.pending.value"
            @click="exportCsv"
            >Export CSV</UButton
          >
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <p class="text-sm font-medium text-highlighted">Everything (JSON)</p>
            <p class="text-[13px] text-muted">
              Accounts, categories, budgets, goals, schedules and transactions.
            </p>
          </div>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-download"
            :loading="json.pending.value"
            @click="exportJson"
            >Export JSON</UButton
          >
        </div>
      </div>
    </Panel>
    <Panel
      v-if="isDemo"
      title="Demo data"
      description="Sample records are stored only in this browser."
    >
      <div class="flex flex-wrap gap-2">
        <UButton color="neutral" variant="outline" icon="i-lucide-rotate-ccw" @click="demo.reset"
          >Reset demo data</UButton
        >
        <UButton color="neutral" variant="ghost" icon="i-lucide-log-out" @click="demo.exit"
          >Exit demo</UButton
        >
      </div>
    </Panel>
  </div>
</template>
