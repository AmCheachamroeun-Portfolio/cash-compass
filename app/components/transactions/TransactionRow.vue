<script setup lang="ts">
import { categoryLabel } from '#shared/finance/categories'
import type { Account, Category, Transaction } from '#shared/types/domain'

const props = defineProps<{
  transaction: Transaction
  accounts: Map<string, Account>
  categories: Map<string, Category>
  /** Leading text of the second line, usually the date. */
  meta?: string
  perspective?: string
}>()

const account = computed(() => props.accounts.get(props.transaction.accountId))
const target = computed(() => props.accounts.get(props.transaction.toAccountId ?? ''))
const category = computed(() => props.categories.get(props.transaction.categoryId ?? ''))
const { t } = useLanguage()
const detail = computed(() =>
  [
    props.meta,
    target.value
      ? `${account.value?.name} → ${target.value.name}`
      : category.value && categoryLabel(category.value, t),
    target.value ? undefined : account.value?.name,
  ]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <div class="flex min-w-0 items-center gap-3">
    <IconTile :icon="category?.icon ?? 'repeat'" :color="category?.color ?? 'stone'" />
    <div class="min-w-0 flex-1">
      <p class="flex items-center gap-1.5 text-sm font-medium text-highlighted">
        <span class="truncate">{{ transaction.description }}</span>
        <UIcon
          v-if="transaction.receiptPath"
          name="i-lucide-paperclip"
          class="size-3.5 shrink-0 text-muted"
          :aria-label="t('tx.hasReceipt')"
        />
        <UIcon
          v-if="transaction.recurringId"
          name="i-lucide-repeat"
          class="size-3.5 shrink-0 text-muted"
          :aria-label="t('tx.recurring')"
        />
      </p>
      <p class="truncate text-xs text-muted">{{ detail }}</p>
    </div>
    <TransactionAmount
      :transaction="transaction"
      :currency="account?.currency ?? 'USD'"
      :to-currency="target?.currency"
      :perspective="perspective"
      class="text-sm"
    />
    <slot />
  </div>
</template>
