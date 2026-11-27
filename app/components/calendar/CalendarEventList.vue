<script setup lang="ts">
import type { CalendarEvent } from '#shared/finance/calendar'

defineProps<{ events: CalendarEvent[]; showDate?: boolean }>()
const { t } = useLanguage()
const { money, date, accountsById, categoriesById } = useWorkspace()
const { menu } = useTransactionActions()

const category = (event: CalendarEvent) => categoriesById.value.get(event.categoryId ?? '')

function icon(event: CalendarEvent) {
  if (event.goal) return event.goal.icon
  return category(event)?.icon ?? 'repeat'
}

function detail(event: CalendarEvent, showDate: boolean) {
  const parts = showDate ? [date(event.date, 'short')] : []
  if (event.goal) {
    parts.push(t(event.completed ? 'calendar.goalReached' : 'calendar.goalDue'))
  } else {
    parts.push(t(`calendar.${event.status}`))
    const source = event.transaction && accountsById.value.get(event.transaction.accountId)
    if (source) parts.push(source.name)
  }
  return parts.join(' · ')
}

function amount(event: CalendarEvent) {
  if (event.goal) return money(event.amount, event.currency)
  if (event.kind === 'income') return money(event.amount, event.currency, { signed: true })
  if (event.kind === 'transfer') return money(event.amount, event.currency)
  return money(`-${event.amount}`, event.currency, { signed: true })
}
</script>

<template>
  <ul class="divide-y divide-muted">
    <li v-for="event in events" :key="event.key" class="flex items-center gap-3 py-2.5 ps-5 pe-3">
      <IconTile
        :icon="icon(event)"
        :color="event.goal?.color ?? category(event)?.color ?? 'stone'"
        size="sm"
      />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm text-highlighted">{{ event.title }}</p>
        <p class="truncate text-xs" :class="event.status === 'due' ? 'text-caution' : 'text-muted'">
          {{ detail(event, showDate) }}
        </p>
      </div>
      <p
        class="figure text-sm font-medium whitespace-nowrap"
        :class="
          event.kind === 'income'
            ? 'text-positive'
            : event.kind === 'transfer' || event.goal
              ? 'text-muted'
              : 'text-highlighted'
        "
      >
        {{ amount(event) }}
      </p>
      <UDropdownMenu
        v-if="event.transaction"
        :items="menu(event.transaction)"
        :content="{ align: 'end' }"
      >
        <UButton
          icon="i-lucide-ellipsis-vertical"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('calendar.actions', { name: event.title })"
        />
      </UDropdownMenu>
      <UButton
        v-else
        icon="i-lucide-chevron-right"
        color="neutral"
        variant="ghost"
        size="sm"
        :to="event.goal ? '/app/goals' : '/app/recurring'"
        :aria-label="event.goal ? t('calendar.viewGoals') : t('calendar.manage')"
      />
    </li>
  </ul>
</template>
