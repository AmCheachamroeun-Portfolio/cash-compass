<script setup lang="ts">
import { formatMoney } from '#shared/finance/money'
import type { CurrencyCode, Transaction } from '#shared/types/domain'

const props = defineProps<{
  transaction: Transaction
  currency: CurrencyCode
  /** When viewing one account, transfers are signed from its point of view. */
  perspective?: string
  toCurrency?: CurrencyCode
}>()

const view = computed(() => {
  const t = props.transaction
  if (t.type === 'income')
    return { text: `+${formatMoney(t.amount, props.currency)}`, tone: 'text-positive' }
  if (t.type === 'expense')
    return { text: `−${formatMoney(t.amount, props.currency)}`, tone: 'text-highlighted' }
  if (props.perspective && t.toAccountId === props.perspective) {
    return {
      text: `+${formatMoney(t.toAmount!, props.toCurrency ?? props.currency)}`,
      tone: 'text-muted',
    }
  }
  const sign = props.perspective ? '−' : ''
  return { text: `${sign}${formatMoney(t.amount, props.currency)}`, tone: 'text-muted' }
})
</script>

<template>
  <span class="figure whitespace-nowrap font-medium" :class="view.tone">{{ view.text }}</span>
</template>
