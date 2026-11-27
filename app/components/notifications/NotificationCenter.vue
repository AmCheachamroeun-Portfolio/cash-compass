<script setup lang="ts">
import { categoryLabel } from '#shared/finance/categories'
import { daysBetween, todayISO } from '#shared/finance/dates'
import { numberLocale } from '#shared/i18n'
import type { Notice, NotificationType } from '#shared/finance/notifications'

const { t, locale } = useLanguage()
const { notices, unread, isRead, setRead } = useNotifications()
const { money, date, categoriesById } = useWorkspace()
const store = useFinanceStore()
const route = useRoute()
const open = ref(false)
watch(
  () => route.fullPath,
  () => (open.value = false),
)

const ICONS: Record<NotificationType, string> = {
  payment: 'i-lucide-calendar-clock',
  subscription: 'i-lucide-repeat',
  budgetApproaching: 'i-lucide-gauge',
  budgetExceeded: 'i-lucide-gauge',
  goalCompleted: 'i-lucide-circle-check',
  goalDeadline: 'i-lucide-target',
  goalOverdue: 'i-lucide-target',
  negativeAccount: 'i-lucide-trending-down',
  negativeTotal: 'i-lucide-trending-down',
}

function when(day: string) {
  const days = daysBetween(todayISO(), day)
  if (days === 0) return t('notice.today')
  return days === 1 ? t('notice.tomorrow') : t('notice.inDays', { count: days })
}

function title(notice: Notice) {
  const category = categoriesById.value.get(notice.categoryId ?? '')
  const name = category ? categoryLabel(category, t) : (notice.name ?? t('notice.overall'))
  return t(`notice.${notice.type}`, {
    name,
    when: notice.type === 'goalOverdue' ? '' : when(notice.date),
    percent: new Intl.NumberFormat(numberLocale(locale.value), { style: 'percent' }).format(
      notice.ratio ?? 0,
    ),
  })
}

function detail(notice: Notice) {
  const amount = money(notice.amount, notice.currency)
  switch (notice.type) {
    case 'payment':
    case 'subscription':
      return `${amount} · ${date(notice.date)}`
    case 'budgetApproaching':
      return t('notice.left', { amount })
    case 'budgetExceeded':
      return t('notice.over', { amount })
    case 'goalCompleted':
      return `${t('notice.savedAmount', { amount })} · ${date(notice.date)}`
    case 'goalDeadline':
    case 'goalOverdue':
      return `${t('notice.toGo', { amount })} · ${date(notice.date)}`
    default:
      return t('notice.projected', { amount, date: date(notice.date) })
  }
}

function follow(notice: Notice) {
  if (!isRead(notice)) setRead([notice.key], true)
  open.value = false
  navigateTo(notice.link)
}
const label = computed(() =>
  unread.value.length ? t('notice.open', { count: unread.value.length }) : t('notice.openNone'),
)
</script>

<template>
  <USlideover v-model:open="open" :title="t('notice.title')" :ui="{ content: 'max-w-sm' }">
    <UButton
      color="neutral"
      variant="ghost"
      class="relative"
      icon="i-lucide-bell"
      :aria-label="label"
      :disabled="store.status !== 'ready'"
    >
      <span
        v-if="unread.length"
        aria-hidden="true"
        class="absolute end-1 top-1 size-2 rounded-full bg-primary ring-2 ring-(--cc-canvas)"
      />
    </UButton>
    <template #description>
      <span class="sr-only">{{ label }}</span>
    </template>
    <template #body>
      <div class="-mx-4 -my-4 sm:-mx-6 sm:-my-6">
        <EmptyState
          v-if="!notices.length"
          icon="i-lucide-bell"
          :title="t('notice.empty')"
          :description="t('notice.emptyHint')"
        />
        <template v-else>
          <div class="flex h-11 items-center justify-end border-b border-muted px-3">
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              icon="i-lucide-check-check"
              :disabled="!unread.length"
              @click="
                setRead(
                  unread.map((n) => n.key),
                  true,
                )
              "
            >
              {{ t('notice.markAll') }}
            </UButton>
          </div>
          <ul class="divide-y divide-muted border-b border-muted">
            <li
              v-for="notice in notices"
              :key="notice.key"
              class="flex items-start"
              :class="!isRead(notice) && 'bg-primary/5'"
            >
              <button
                type="button"
                class="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3 ps-4 text-start -outline-offset-2 sm:ps-6"
                @click="follow(notice)"
              >
                <UIcon
                  :name="ICONS[notice.type]"
                  class="mt-0.5 size-4.5 shrink-0"
                  :class="notice.tone === 'warning' ? 'text-negative' : 'text-muted'"
                />
                <span class="min-w-0">
                  <span
                    class="block text-sm"
                    :class="isRead(notice) ? 'text-toned' : 'font-medium text-highlighted'"
                  >
                    <span v-if="!isRead(notice)" class="sr-only">{{ t('notice.unread') }}: </span>
                    {{ title(notice) }}
                  </span>
                  <span class="figure block text-xs text-muted">{{ detail(notice) }}</span>
                </span>
              </button>
              <UTooltip :text="t(isRead(notice) ? 'notice.markUnread' : 'notice.markRead')">
                <UButton
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  class="m-2"
                  :icon="isRead(notice) ? 'i-lucide-circle-dot' : 'i-lucide-check'"
                  :aria-label="`${t(isRead(notice) ? 'notice.markUnread' : 'notice.markRead')}: ${title(notice)}`"
                  @click="setRead([notice.key], !isRead(notice))"
                />
              </UTooltip>
            </li>
          </ul>
        </template>
        <div class="p-4 sm:px-6">
          <PanelLink to="/app/settings?tab=notifications" :label="t('notice.settings')" />
        </div>
      </div>
    </template>
  </USlideover>
</template>
