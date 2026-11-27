<script setup lang="ts">
import { daysBetween, todayISO } from '#shared/finance/dates'
import type { UpcomingPayment } from '#shared/finance/recurring'

defineProps<{ items: UpcomingPayment[] }>()
const { accountsById, categoriesById, money, date } = useWorkspace()
const { t } = useLanguage()
const when = (value: string) => {
  const days = daysBetween(todayISO(), value)
  if (days < 0) return t('due.now')
  if (days === 0) return t('date.today')
  return days === 1 ? t('due.tomorrow') : t('due.inDays', { count: days })
}
</script>

<template>
  <EmptyState v-if="!items.length" compact icon="i-lucide-calendar-check" :title="t('due.none')" />
  <ul v-else class="divide-y divide-muted">
    <li
      v-for="item in items"
      :key="`${item.rule.id}-${item.date}`"
      class="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
    >
      <IconTile
        :icon="categoriesById.get(item.rule.categoryId ?? '')?.icon ?? 'repeat'"
        :color="categoriesById.get(item.rule.categoryId ?? '')?.color"
        size="sm"
      />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm text-highlighted">{{ item.rule.name }}</p>
        <p class="text-xs text-muted">{{ date(item.date, 'short') }} · {{ when(item.date) }}</p>
      </div>
      <p
        class="figure text-sm font-medium"
        :class="item.rule.type === 'income' ? 'text-positive' : 'text-highlighted'"
      >
        {{ item.rule.type === 'income' ? '+' : '−'
        }}{{ money(item.rule.amount, accountsById.get(item.rule.accountId)?.currency) }}
      </p>
    </li>
  </ul>
</template>
