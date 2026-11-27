<script setup lang="ts">
import { ACCOUNT_TYPES } from '#shared/finance/constants'
import { monthRange, monthOf, shiftDays, todayISO, formatDate } from '#shared/finance/dates'
import { balanceHistory, effectOn, isLiability } from '#shared/finance/ledger'
import { sumMoney } from '#shared/finance/money'

definePageMeta({ layout: 'app', title: 'Account' })

const route = useRoute()
const { store, data, money } = useWorkspace()
const editor = useTransactionEditor()
const confirm = useConfirm()
const { run } = useAction()
const theme = useChartTheme()
const editing = ref(false)
const today = todayISO()

const account = computed(() => data.value.accounts.find((a) => a.id === route.params.id))
useHead({ title: () => account.value?.name ?? 'Account' })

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
    .filter((t) => t.date >= month.from && t.date <= month.to)
    .map((t) => effectOn(t, account.value?.id ?? ''))
  return {
    in: sumMoney(effects.filter((e) => e.gt(0))),
    out: sumMoney(effects.filter((e) => e.lt(0)).map((e) => e.abs())),
  }
})
const option = computed(() =>
  chartOption(
    theme.value,
    account.value?.currency ?? 'USD',
    history.value.map((p) => formatDate(p.date, data.value.preferences.dateFormat, 'short')),
    [
      {
        name: 'Balance',
        color: theme.value.accent,
        data: history.value.map((p) => p.balance),
        type: 'line',
        area: true,
      },
    ],
    { zeroBased: false },
  ),
)

async function toggleArchive() {
  const current = account.value!
  if (!current.archivedAt) {
    const yes = await confirm.ask({
      title: `Archive “${current.name}”?`,
      description: `Its balance of ${money(current.balance, current.currency)} will no longer count toward totals, and its recurring payments will be paused. History is kept.`,
      confirmLabel: 'Archive',
    })
    if (!yes) return
  }
  await run(
    () => store.mutate((repo) => repo.setAccountArchived(current.id, !current.archivedAt)),
    current.archivedAt ? 'Account restored' : 'Account archived',
  )
}

async function remove() {
  const current = account.value!
  const yes = await confirm.ask({
    title: `Delete “${current.name}”?`,
    description:
      'Only accounts without any transactions or schedules can be deleted. This cannot be undone.',
    confirmLabel: 'Delete account',
    destructive: true,
  })
  if (!yes) return
  const done = await run(async () => {
    await useRepository().deleteAccount(current.id)
  }, 'Account deleted')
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
      <UIcon name="i-lucide-chevron-left" class="size-4" /> All accounts
    </NuxtLink>
    <div v-if="!account" class="panel">
      <EmptyState icon="i-lucide-search-x" title="Account not found">
        <UButton to="/app/accounts">View accounts</UButton>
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
              {{ ACCOUNT_TYPES.find((t) => t.value === account!.type)?.label }} ·
              {{ account.currency }}
              <span v-if="account.archivedAt"> · Archived</span>
            </p>
          </div>
        </div>
        <template #actions>
          <UButton
            v-if="!account.archivedAt"
            icon="i-lucide-plus"
            @click="editor.create({ accountId: account.id })"
            >Transaction</UButton
          >
          <UButton color="neutral" variant="outline" icon="i-lucide-pencil" @click="editing = true"
            >Edit</UButton
          >
          <UButton
            color="neutral"
            variant="outline"
            :icon="account.archivedAt ? 'i-lucide-archive-restore' : 'i-lucide-archive'"
            @click="toggleArchive"
          >
            {{ account.archivedAt ? 'Restore' : 'Archive' }}
          </UButton>
          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            aria-label="Delete account"
            @click="remove"
          />
        </template>
      </PageToolbar>
      <StatStrip
        :items="[
          isLiability(account) && account.balance.startsWith('-')
            ? { label: 'Amount owed', value: money(account.balance.slice(1), account.currency) }
            : { label: 'Current balance', value: money(account.balance, account.currency) },
          { label: 'Starting balance', value: money(account.initialBalance, account.currency) },
          {
            label: 'In this month',
            value: money(flows.in, account.currency),
            hint: 'Including transfers',
          },
          {
            label: 'Out this month',
            value: money(flows.out, account.currency),
            hint: 'Including transfers',
          },
        ]"
      />
      <Panel title="Balance history" description="Last six months">
        <ChartFrame
          :option="option"
          :height="220"
          :label="`Balance of ${account.name}`"
          :head="['Date', 'Balance']"
          :rows="history.map((p) => [p.date, money(p.balance, account!.currency)])"
        />
      </Panel>
      <h2 class="pt-2 text-sm font-semibold text-highlighted">Transactions</h2>
      <TransactionBrowser :key="account.id" :account-id="account.id" />
      <LazyAccountForm v-if="editing" v-model:open="editing" :account="account" />
    </template>
  </div>
</template>
