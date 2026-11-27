<script setup lang="ts">
import { monthRange, monthOf, shiftDays, todayISO } from '#shared/finance/dates'
import { balanceHistory, effectOn, isLiability } from '#shared/finance/ledger'
import { sumMoney } from '#shared/finance/money'

definePageMeta({ layout: 'app', title: 'nav.accounts' })

const route = useRoute()
const { store, data, money, date } = useWorkspace()
const { t, locale } = useLanguage()
const editor = useTransactionEditor()
const confirm = useConfirm()
const { run } = useAction()
const theme = useChartTheme()
const editing = ref(false)
const today = todayISO()

const account = computed(() => data.value.accounts.find((a) => a.id === route.params.id))
useHead({ title: () => account.value?.name ?? t('account.fallbackTitle') })

const history = computed(() =>
  account.value
    ? balanceHistory(
        [{ ...account.value, archivedAt: null }],
        store.ledger,
        { from: shiftDays(today, -180), to: today },
        { currency: account.value.currency, rates: [] },
      )
    : [],
)
const flows = computed(() => {
  const month = monthRange(monthOf(today))
  const effects = store.ledger
    .filter((item) => item.date >= month.from && item.date <= month.to)
    .map((item) => effectOn(item, account.value?.id ?? ''))
  return {
    in: sumMoney(effects.filter((e) => e.gt(0))),
    out: sumMoney(effects.filter((e) => e.lt(0)).map((e) => e.abs())),
  }
})
const option = computed(() =>
  chartOption(
    theme.value,
    account.value?.currency ?? 'USD',
    history.value.map((p) => date(p.date, 'short')),
    [
      {
        name: t('account.balance'),
        color: theme.value.accent,
        data: history.value.map((p) => p.balance),
        type: 'line',
        area: true,
      },
    ],
    { zeroBased: false, locale: locale.value },
  ),
)

async function toggleArchive() {
  const current = account.value!
  if (!current.archivedAt) {
    const yes = await confirm.ask({
      title: t('account.archiveTitle', { name: current.name }),
      description: t('account.archiveDescription', {
        amount: money(current.balance, current.currency),
      }),
      confirmLabel: t('account.archive'),
    })
    if (!yes) return
  }
  await run(
    () => store.mutate((repo) => repo.setAccountArchived(current.id, !current.archivedAt)),
    t(current.archivedAt ? 'account.restored' : 'account.archivedDone'),
  )
}

async function remove() {
  const current = account.value!
  const yes = await confirm.ask({
    title: t('account.deleteTitle', { name: current.name }),
    description: t('account.deleteDescription'),
    confirmLabel: t('account.delete'),
    destructive: true,
  })
  if (!yes) return
  const done = await run(async () => {
    await useRepository().deleteAccount(current.id)
  }, t('account.deleted'))
  if (done) {
    await navigateTo('/app/accounts')
    await store.refresh()
  }
}
</script>

<template>
  <div class="space-y-4">
    <NuxtLink
      to="/app/accounts"
      class="inline-flex items-center gap-1 rounded text-[13px] text-muted hover:text-highlighted"
    >
      <UIcon name="i-lucide-chevron-left" class="size-4" /> {{ t('account.all') }}
    </NuxtLink>
    <div v-if="!account" class="panel">
      <EmptyState icon="i-lucide-search-x" :title="t('account.notFound')">
        <UButton to="/app/accounts">{{ t('account.view') }}</UButton>
      </EmptyState>
    </div>
    <template v-else>
      <PageToolbar>
        <div class="flex items-center gap-3">
          <IconTile :icon="account.icon" :color="account.color" size="lg" />
          <div>
            <h2 class="text-lg font-semibold tracking-tight text-highlighted">
              {{ account.name }}
            </h2>
            <p class="text-[13px] text-muted">
              {{ t(`accountType.${account.type}`) }} ·
              {{ account.currency }}
              <span v-if="account.archivedAt"> · {{ t('account.archived') }}</span>
            </p>
          </div>
        </div>
        <template #actions>
          <UButton
            v-if="!account.archivedAt"
            icon="i-lucide-plus"
            @click="editor.create({ accountId: account.id })"
            >{{ t('account.addTransaction') }}</UButton
          >
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-pencil"
            @click="editing = true"
            >{{ t('ui.edit') }}</UButton
          >
          <UButton
            color="neutral"
            variant="outline"
            :icon="account.archivedAt ? 'i-lucide-archive-restore' : 'i-lucide-archive'"
            @click="toggleArchive"
          >
            {{ t(account.archivedAt ? 'account.restore' : 'account.archive') }}
          </UButton>
          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            :aria-label="t('account.delete')"
            @click="remove"
          />
        </template>
      </PageToolbar>
      <StatStrip
        :items="[
          isLiability(account) && account.balance.startsWith('-')
            ? {
                label: t('account.amountOwed'),
                value: money(account.balance.slice(1), account.currency),
              }
            : {
                label: t('account.currentBalance'),
                value: money(account.balance, account.currency),
              },
          isLiability(account) && account.initialBalance.startsWith('-')
            ? {
                label: t('account.owedStart'),
                value: money(account.initialBalance.slice(1), account.currency),
              }
            : {
                label: t('account.startingBalance'),
                value: money(account.initialBalance, account.currency),
              },
          {
            label: t('account.inMonth'),
            value: money(flows.in, account.currency),
            hint: t('account.includingTransfers'),
          },
          {
            label: t('account.outMonth'),
            value: money(flows.out, account.currency),
            hint: t('account.includingTransfers'),
          },
        ]"
      />
      <Panel :title="t('account.history')" :description="t('account.sixMonths')">
        <ChartFrame
          :option="option"
          :height="220"
          :label="t('account.chartLabel', { name: account.name })"
          :head="[t('tx.date'), t('account.balance')]"
          :rows="history.map((p) => [p.date, money(p.balance, account!.currency)])"
        />
      </Panel>
      <h2 class="pt-2 text-sm font-semibold text-highlighted">
        {{ t('account.transactions') }}
      </h2>
      <TransactionBrowser :key="account.id" :account-id="account.id" />
      <LazyAccountForm v-if="editing" v-model:open="editing" :account="account" />
    </template>
  </div>
</template>
