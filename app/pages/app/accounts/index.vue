<script setup lang="ts">
import { convert } from '#shared/finance/currency'
import { todayISO } from '#shared/finance/dates'
import { isLiability, netWorth } from '#shared/finance/ledger'
import { roundMoney } from '#shared/finance/money'
import type { AccountWithBalance } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'nav.accounts' })
const { t } = useLanguage()
useHead({ title: () => t('nav.accounts') })

const { store, data, currency, activeAccounts, money } = useWorkspace()
const adding = ref(false)
const showArchived = ref(false)
const worth = computed(() => netWorth(data.value.accounts, store.reporting))
const archived = computed(() => data.value.accounts.filter((a) => a.archivedAt))
const groups = computed(() =>
  [
    {
      title: t('account.assets'),
      description: t('account.assetsHint'),
      items: activeAccounts.value.filter((a) => !isLiability(a)),
    },
    {
      title: t('account.credit'),
      description: t('account.creditHint'),
      items: activeAccounts.value.filter(isLiability),
    },
    {
      title: t('account.archived'),
      description: t('account.archivedHint'),
      items: showArchived.value ? archived.value : [],
    },
  ].filter((group) => group.items.length),
)
const converted = (a: AccountWithBalance) => {
  if (a.currency === currency.value) return null
  const value = convert(a.balance, a.currency, currency.value, data.value.rates, todayISO())
  return value ? `≈ ${money(roundMoney(value, currency.value))}` : t('account.noRate')
}
const shown = (a: AccountWithBalance) =>
  isLiability(a) && a.balance.startsWith('-')
    ? { value: money(a.balance.slice(1), a.currency), note: t('account.owed') }
    : {
        value: money(a.balance, a.currency),
        note: isLiability(a) && a.balance !== '0' ? t('account.inCredit') : '',
      }
</script>

<template>
  <div class="space-y-4">
    <PageToolbar>
      <p class="text-sm text-muted">{{ t('account.totalsIn', { currency }) }}</p>
      <template #actions>
        <USwitch
          v-if="archived.length"
          v-model="showArchived"
          :label="t('account.showArchived')"
          class="me-2"
        />
        <UButton icon="i-lucide-plus" @click="adding = true">{{ t('account.new') }}</UButton>
      </template>
    </PageToolbar>
    <MissingRates :currencies="worth.missing" :target="currency" />
    <StatStrip
      :items="[
        { label: t('account.netBalance'), value: money(worth.net) },
        { label: t('account.assets'), value: money(worth.assets) },
        {
          label: t('account.liabilities'),
          value: money(worth.liabilities),
          hint: t('account.subtracted'),
        },
      ]"
    />

    <div v-if="!data.accounts.length" class="panel">
      <EmptyState
        icon="i-lucide-wallet"
        :title="t('account.none')"
        :description="t('account.noneHint')"
      >
        <UButton @click="adding = true">{{ t('account.new') }}</UButton>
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
              <p class="text-xs text-muted">
                {{ t(`accountType.${account.type}`) }} · {{ account.currency }}
              </p>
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
