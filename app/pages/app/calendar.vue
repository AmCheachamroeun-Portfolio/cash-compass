<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import {
  CALENDAR_KINDS,
  calendarEvents,
  monthGrid,
  type CalendarEvent,
  type CalendarKind,
} from '#shared/finance/calendar'
import {
  formatMonth,
  formatWeekday,
  monthOf,
  monthRange,
  shiftDays,
  todayISO,
} from '#shared/finance/dates'
import type { ISODate } from '#shared/types/domain'

definePageMeta({ layout: 'app', title: 'nav.calendar' })

const { t, language } = useLanguage()
useHead({ title: () => t('nav.calendar') })

const { store, data, date } = useWorkspace()
const editor = useTransactionEditor()
const today = todayISO()

const month = useState('calendar-month', () => monthOf(today))
const selected = useState<ISODate>('calendar-day', () => today)
const hidden = useState<CalendarKind[]>('calendar-hidden', () => [])
const phone = useMediaQuery('(max-width: 639px)')
const chosenView = useState<'month' | 'agenda' | null>('calendar-view', () => null)
const view = computed({
  get: () => chosenView.value ?? (phone.value ? 'agenda' : 'month'),
  set: (value: 'month' | 'agenda') => (chosenView.value = value),
})

// The selected day always belongs to the month on screen.
watch(
  month,
  (value) => {
    if (monthOf(selected.value) !== value) {
      selected.value = value === monthOf(today) ? today : monthRange(value).from
    }
  },
  { immediate: true },
)

const grid = computed(() => monthGrid(month.value))
const { error: historyError, retry: loadHistory } = useLedgerRange(() => grid.value.from)

const visible = (event: CalendarEvent) => !hidden.value.includes(event.kind)
const events = computed(() =>
  calendarEvents(data.value, store.ledger, grid.value, today).filter(visible),
)
const byDay = computed(() => {
  const days = new Map<ISODate, CalendarEvent[]>()
  for (const event of events.value) {
    days.set(event.date, [...(days.get(event.date) ?? []), event])
  }
  return days
})
const on = (day: ISODate) => byDay.value.get(day) ?? []

const weeks = computed(() => {
  const days: ISODate[] = []
  for (let day = grid.value.from; day <= grid.value.to; day = shiftDays(day, 1)) days.push(day)
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7))
})
const weekdays = computed(() =>
  // 5 January 2026 was a Monday.
  Array.from({ length: 7 }, (_, i) => {
    const day = shiftDays('2026-01-05', i)
    return {
      short: formatWeekday(day, false, language.value),
      long: formatWeekday(day, true, language.value),
    }
  }),
)

const agenda = computed(() => [...byDay.value].filter(([day]) => monthOf(day) === month.value))
// This month's list opens at today; the days already gone are one tap away.
const showEarlier = ref(false)
watch(month, () => (showEarlier.value = false))
const earlier = computed(() =>
  month.value === monthOf(today) ? agenda.value.filter(([day]) => day < today).length : 0,
)
const agendaDays = computed(() =>
  earlier.value && !showEarlier.value ? agenda.value.slice(earlier.value) : agenda.value,
)
const upcoming = computed(() => {
  const range = { from: shiftDays(today, 1), to: shiftDays(today, 14) }
  return calendarEvents(data.value, store.ledger, range, today).filter(visible).slice(0, 8)
})

function toggle(kind: CalendarKind) {
  hidden.value = hidden.value.includes(kind)
    ? hidden.value.filter((k) => k !== kind)
    : [...hidden.value, kind]
}

const DOT: Record<CalendarKind, string> = {
  income: 'border-pine-600 bg-pine-600 dark:border-pine-300 dark:bg-pine-300',
  expense: 'border-(--ui-text-toned) bg-(--ui-text-toned)',
  transfer: 'border-sky-700 bg-sky-700 dark:border-sky-300 dark:bg-sky-300',
  subscription: 'border-brass-500 bg-brass-500 dark:border-brass-300 dark:bg-brass-300',
  goal: 'border-brass-500 bg-brass-500 dark:border-brass-300 dark:bg-brass-300',
}
/** Filled once it has happened, outlined while it is still to come. Goals are diamonds. */
const marker = (event: CalendarEvent) => [
  'size-1.5 shrink-0 border',
  event.kind === 'goal' ? 'rotate-45' : 'rounded-full',
  DOT[event.kind],
  event.status === 'recorded' && !(event.kind === 'goal' && !event.completed)
    ? ''
    : 'bg-transparent!',
]

const dayLabel = (day: ISODate) => t('calendar.day', { date: date(day), count: on(day).length })

const gridElement = useTemplateRef('gridElement')
const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}
async function move(event: KeyboardEvent) {
  const step = STEPS[event.key]
  if (!step) return
  event.preventDefault()
  selected.value = shiftDays(selected.value, step)
  if (monthOf(selected.value) !== month.value) month.value = monthOf(selected.value)
  await nextTick()
  gridElement.value?.querySelector<HTMLElement>(`[data-day="${selected.value}"]`)?.focus()
}
function pick(day: ISODate) {
  selected.value = day
  if (monthOf(day) !== month.value) month.value = monthOf(day)
}
const views = computed(() =>
  (['month', 'agenda'] as const).map((value) => ({ value, label: t(`calendar.${value}`) })),
)
</script>

<template>
  <div class="space-y-4">
    <HistoryAlert :message="historyError" @retry="loadHistory" />
    <PageToolbar>
      <MonthStepper v-model="month" />
      <template #actions>
        <SegmentedControl v-model="view" :options="views" :label="t('calendar.view')" />
      </template>
    </PageToolbar>

    <fieldset class="flex flex-wrap gap-1.5">
      <legend class="sr-only">{{ t('calendar.filters') }}</legend>
      <label
        v-for="kind in CALENDAR_KINDS"
        :key="kind"
        class="flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-[13px] transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary"
        :class="
          hidden.includes(kind)
            ? 'border-default text-muted'
            : 'border-accented bg-default text-highlighted'
        "
      >
        <input
          type="checkbox"
          class="sr-only"
          :checked="!hidden.includes(kind)"
          @change="toggle(kind)"
        />
        <span
          class="size-2 border"
          :class="[
            kind === 'goal' ? 'rotate-45' : 'rounded-full',
            DOT[kind],
            hidden.includes(kind) && 'opacity-35',
          ]"
        />
        <span :class="hidden.includes(kind) && 'line-through'">{{ t(`calendar.${kind}`) }}</span>
      </label>
    </fieldset>

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
      <div class="min-w-0 space-y-4 xl:col-span-2">
        <template v-if="view === 'month'">
          <div class="panel overflow-hidden">
            <div
              ref="gridElement"
              role="grid"
              :aria-label="t('calendar.grid', { month: formatMonth(month, 'MMMM yyyy', language) })"
              @keydown="move"
            >
              <div role="row" class="grid grid-cols-7 border-b border-default">
                <div
                  v-for="weekday in weekdays"
                  :key="weekday.long"
                  role="columnheader"
                  :aria-label="weekday.long"
                  class="truncate px-1 py-2 text-center text-xs font-medium text-muted sm:text-start sm:px-2"
                >
                  {{ weekday.short }}
                </div>
              </div>
              <div
                v-for="week in weeks"
                :key="week[0]"
                role="row"
                class="grid grid-cols-7 divide-x divide-muted border-b border-muted last:border-b-0"
              >
                <button
                  v-for="day in week"
                  :key="day"
                  type="button"
                  role="gridcell"
                  :data-day="day"
                  :tabindex="day === selected ? 0 : -1"
                  :aria-selected="day === selected"
                  :aria-current="day === today ? 'date' : undefined"
                  :aria-label="dayLabel(day)"
                  class="flex h-14 min-w-0 cursor-pointer flex-col items-center gap-1 p-1 text-start transition-colors -outline-offset-2 hover:bg-elevated sm:h-24 sm:items-stretch sm:p-1.5"
                  :class="[
                    day === selected && 'bg-primary/8 ring-1 ring-primary ring-inset',
                    monthOf(day) !== month && 'bg-muted',
                  ]"
                  @click="pick(day)"
                >
                  <!-- The button's label already says the date and what falls on it. -->
                  <span
                    aria-hidden="true"
                    class="figure grid size-5.5 place-items-center rounded-full text-xs"
                    :class="
                      day === today
                        ? 'bg-primary font-semibold text-inverted'
                        : monthOf(day) === month
                          ? 'text-highlighted'
                          : 'text-muted'
                    "
                  >
                    {{ Number(day.slice(8)) }}
                  </span>
                  <span
                    aria-hidden="true"
                    class="flex max-w-full flex-wrap justify-center gap-0.5 sm:hidden"
                  >
                    <span
                      v-for="item in on(day).slice(0, 4)"
                      :key="item.key"
                      :class="marker(item)"
                    />
                  </span>
                  <span aria-hidden="true" class="hidden min-w-0 flex-col gap-0.5 sm:flex">
                    <span
                      v-for="item in on(day).slice(0, 2)"
                      :key="item.key"
                      class="flex min-w-0 items-center gap-1.5 text-[11px] leading-4"
                      :class="item.status === 'recorded' ? 'text-default' : 'text-muted'"
                    >
                      <span :class="marker(item)" />
                      <span class="truncate">{{ item.title }}</span>
                    </span>
                    <span v-if="on(day).length > 2" class="ps-3 text-[11px] leading-4 text-muted">
                      {{ t('calendar.more', { count: on(day).length - 2 }) }}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
          <p class="flex flex-wrap gap-x-4 text-xs text-muted">
            <span class="flex items-center gap-1.5">
              <span class="size-2 rounded-full bg-(--ui-text-toned)" />
              {{ t('calendar.legendDone') }}
            </span>
            <span class="flex items-center gap-1.5">
              <span class="size-2 rounded-full border border-(--ui-text-toned)" />
              {{ t('calendar.legendAhead') }}
            </span>
          </p>
        </template>

        <div v-else class="panel overflow-hidden">
          <EmptyState
            v-if="!agenda.length"
            icon="i-lucide-calendar"
            :title="t('calendar.emptyMonth')"
            :description="hidden.length ? t('calendar.emptyFiltered') : undefined"
          >
            <UButton icon="i-lucide-plus" @click="editor.create({ date: selected })">
              {{ t('calendar.add') }}
            </UButton>
          </EmptyState>
          <UButton
            v-if="earlier"
            block
            color="neutral"
            variant="ghost"
            size="sm"
            :icon="showEarlier ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'"
            class="rounded-none border-b border-muted"
            :aria-expanded="showEarlier"
            @click="showEarlier = !showEarlier"
          >
            {{
              showEarlier
                ? t('calendar.hideEarlier')
                : t('calendar.showEarlier', { count: earlier })
            }}
          </UButton>
          <p v-if="earlier && !agendaDays.length" class="px-4 py-5 text-[13px] text-muted">
            {{ t('calendar.nothingAhead') }}
          </p>
          <section
            v-for="[day, list] in agendaDays"
            :key="day"
            class="border-b border-muted last:border-b-0"
          >
            <header class="flex items-center justify-between gap-3 bg-muted py-1 ps-4 pe-2">
              <h2 class="text-xs font-medium text-highlighted">
                {{ date(day) }}
                <span v-if="day === today" class="text-primary">· {{ t('date.today') }}</span>
              </h2>
              <UButton
                icon="i-lucide-plus"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="`${t('calendar.add')} · ${date(day)}`"
                @click="editor.create({ date: day })"
              />
            </header>
            <CalendarEventList :events="list" />
          </section>
        </div>
      </div>

      <div class="space-y-4">
        <Panel
          v-if="view === 'month'"
          :title="date(selected)"
          :description="selected === today ? t('date.today') : t('calendar.selected')"
          flush
        >
          <template #actions>
            <UButton
              icon="i-lucide-plus"
              color="neutral"
              variant="outline"
              size="sm"
              @click="editor.create({ date: selected })"
            >
              {{ t('calendar.add') }}
            </UButton>
          </template>
          <p v-if="!on(selected).length" class="px-5 pb-5 text-[13px] text-muted">
            {{ t('calendar.empty') }}
          </p>
          <CalendarEventList v-else :events="on(selected)" class="border-t border-muted" />
        </Panel>
        <Panel
          :title="t('calendar.upcoming')"
          :description="t('calendar.upcomingDescription')"
          flush
        >
          <p v-if="!upcoming.length" class="px-5 pb-5 text-[13px] text-muted">
            {{ t('calendar.nothingUpcoming') }}
          </p>
          <CalendarEventList v-else :events="upcoming" show-date class="border-t border-muted" />
        </Panel>
      </div>
    </div>
  </div>
</template>
