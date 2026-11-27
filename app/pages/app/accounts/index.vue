<script setup lang="ts">
import { ACCOUNT_TYPES } from '#shared/finance/constants'
import { convert } from '#shared/finance/currency'
import { isLiability, netWorth } from '#shared/finance/ledger'
import { roundMoney } from '#shared/finance/money'
import type { AccountWithBalance } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'Accounts' })
useHead({ title: 'Accounts' })

const { store, data, currency, activeAccounts, money } = useWorkspace()
const adding = ref(false)
const showArchived = ref(false)
const worth = computed(() => netWorth(data.value.accounts, store.reporting))
const archived = computed(() => data.value.accounts.filter((a) => a.archivedAt))
const groups = computed(() =>
  [
    {
      title: 'Assets',
      description: 'Money you have',
      items: activeAccounts.value.filter((a) => !isLiability(a)),
    },
    {
      title: 'Credit and liabilities',
      description: 'Money you owe',
      items: activeAccounts.value.filter(isLiability),
    },
    {
      title: 'Archived',
      description: 'Not counted in totals',
      items: showArchived.value ? archived.value : [],
    },
  ].filter((group) => group.items.length),
)
const typeLabel = (a: AccountWithBalance) => ACCOUNT_TYPES.find((t) => t.value === a.type)?.label
const converted = (a: AccountWithBalance) => {
  if (a.currency === currency.value) return null
  const value = convert(a.balance, a.currency, currency.value, data.value.rates)
  return value ? `≈ ${money(roundMoney(value, currency.value))}` : 'No exchange rate'
}
const shown = (a: AccountWithBalance) =>
  isLiability(a) && a.balance.startsWith('-')
    ? { value: money(a.balance.slice(1), a.currency), note: 'owed' }
    : {
        value: money(a.balance, a.currency),
        note: isLiability(a) && a.balance !== '0' ? 'in credit' : '',
      }
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <p class="text-sm text-muted">Totals in {{ currency }}, using your exchange rates.</p>
      <template #actions>
        <USwitch v-if="archived.length" v-model="showArchived" label="Show archived" class="me-2" />
        <UButton icon="i-lucide-plus" @click="adding = true">New account</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="worth.missing" :target="currency" />
    <StatStrip
      :items="[
        { label: 'Net balance', value: money(worth.net) },
        { label: 'Assets', value: money(worth.assets) },
        {
          label: 'Liabilities',
          value: money(worth.liabilities),
          hint: 'Subtracted from net balance',
        },
      ]"
    />

    <div v-if="!data.accounts.length" class="panel">
      <EmptyState
        icon="i-lucide-wallet"
        title="No accounts yet"
        description="Add cash, a bank account or a card to begin."
      >
        <UButton @click="adding = true">New account</UButton>
      </EmptyState>
    </div>
    <Panel
      v-for="group in groups"
      :key="group.title"
      :title="group.title"
      :description="group.description"
      flush
    >
      <ul class="divide-y divide-muted border-t border-muted">
        <li v-for="account in group.items" :key="account.id">
          <NuxtLink
            :to="`/app/accounts/${account.id}`"
            class="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted focus-visible:-outline-offset-2"
          >
            <IconTile :icon="account.icon" :color="account.color" size="lg" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-highlighted">{{ account.name }}</p>
              <p class="text-xs text-muted">{{ typeLabel(account) }} · {{ account.currency }}</p>
            </div>
            <div class="text-right">
              <p class="figure text-[15px] font-semibold text-highlighted">
                {{ shown(account).value }}
                <span v-if="shown(account).note" class="text-xs font-normal text-muted">{{
                  shown(account).note
                }}</span>
              </p>
              <p v-if="converted(account)" class="figure text-xs text-muted">
                {{ converted(account) }}
              </p>
            </div>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-dimmed" />
          </NuxtLink>
        </li>
      </ul>
    </Panel>
    <LazyAccountForm v-if="adding" v-model:open="adding" />
  </div>
</template>
