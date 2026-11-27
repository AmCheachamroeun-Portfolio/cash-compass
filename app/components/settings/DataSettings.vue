<script setup lang="ts">
import { exportTransactionsCsv } from '#shared/finance/csv'
import { todayISO } from '#shared/finance/dates'

const { t } = useLanguage()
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
  }, t('dataAdmin.transactionsExported'))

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
  }, t('dataAdmin.dataExported'))
</script>

<template>
  <div class="space-y-4">
    <Panel :title="t('dataAdmin.title')" :description="t('dataAdmin.hint')">
      <div class="divide-y divide-muted">
        <div class="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <p class="text-sm font-medium text-highlighted">{{ t('dataAdmin.csv') }}</p>
            <p class="text-[13px] text-muted">{{ t('dataAdmin.csvHint') }}</p>
          </div>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-download"
            :loading="csv.pending.value"
            @click="exportCsv"
            >{{ t('dataAdmin.exportCsv') }}</UButton
          >
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <p class="text-sm font-medium text-highlighted">{{ t('dataAdmin.json') }}</p>
            <p class="text-[13px] text-muted">
              {{ t('dataAdmin.jsonHint') }}
            </p>
          </div>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-download"
            :loading="json.pending.value"
            @click="exportJson"
            >{{ t('dataAdmin.exportJson') }}</UButton
          >
        </div>
      </div>
    </Panel>
    <Panel v-if="isDemo" :title="t('dataAdmin.demoTitle')" :description="t('dataAdmin.demoHint')">
      <div class="flex flex-wrap gap-2">
        <UButton color="neutral" variant="outline" icon="i-lucide-rotate-ccw" @click="demo.reset">{{
          t('nav.resetDemo')
        }}</UButton>
        <UButton color="neutral" variant="ghost" icon="i-lucide-log-out" @click="demo.exit">{{
          t('nav.exitDemo')
        }}</UButton>
      </div>
    </Panel>
  </div>
</template>
