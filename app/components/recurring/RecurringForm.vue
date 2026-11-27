<script setup lang="ts">
import { FREQUENCIES } from '#shared/finance/constants'
import { todayISO } from '#shared/finance/dates'
import { dueOccurrences } from '#shared/finance/recurring'
import { recurringSchema, type RecurringInput } from '#shared/schemas'
import type { RecurringRule } from '#shared/types/domain'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ rule: RecurringRule | null; subscription?: boolean }>()
const { store, data, activeAccounts, accountsById, categoryName } = useWorkspace()
const { t } = useLanguage()
const { pending, run } = useAction()

const form = reactive({
  name: props.rule?.name ?? '',
  type: props.rule?.type ?? ('expense' as const),
  amount: props.rule?.amount ?? '',
  accountId: props.rule?.accountId ?? activeAccounts.value[0]?.id,
  categoryId: (props.rule?.categoryId ?? undefined) as string | undefined,
  frequency: props.rule?.frequency ?? ('monthly' as const),
  interval: props.rule?.interval ?? 1,
  startDate: props.rule?.startDate ?? todayISO(),
  endDate: props.rule?.endDate ?? '',
  status: props.rule?.status ?? ('active' as const),
  isSubscription: props.rule?.isSubscription ?? props.subscription ?? false,
  notes: props.rule?.notes ?? '',
})
watch(
  () => form.type,
  (type) => {
    form.categoryId = undefined
    if (type === 'income') form.isSubscription = false
  },
)

const accountItems = computed(() =>
  activeAccounts.value.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` })),
)
const categoryItems = computed(() =>
  data.value.categories
    .filter((c) => c.kind === form.type && (!c.archivedAt || c.id === form.categoryId))
    .map((c) => ({ value: c.id, label: categoryName(c)! })),
)
const frequencyItems = computed(() =>
  FREQUENCIES.map((value) => ({ value, label: t(`frequency.${value}`) })),
)

/** Warn before a past start date creates history. */
const backfill = computed(() => {
  if (props.rule || !/^\d{4}-\d{2}-\d{2}$/.test(form.startDate) || form.startDate >= todayISO())
    return 0
  if (!Number.isInteger(Number(form.interval)) || Number(form.interval) < 1) return 0
  return dueOccurrences(
    {
      ...form,
      interval: Number(form.interval),
      endDate: form.endDate || null,
      nextDate: form.startDate,
      status: 'active',
      id: '',
      categoryId: null,
      accountId: '',
    },
    todayISO(),
  ).dates.length
})

async function save(input: RecurringInput) {
  const done = await run(
    async () => {
      await store.mutate((repo) => repo.saveRecurring(input, props.rule?.id))
      await store.recordDuePayments()
    },
    t(props.rule ? 'schedule.updated' : 'schedule.created'),
  )
  if (done) open.value = false
}
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="t(rule ? 'schedule.edit' : 'schedule.newTitle')"
    :schema="recurringSchema"
    :state="form"
    :submit-label="t(rule ? 'ui.saveChanges' : 'schedule.create')"
    :pending="pending"
    @submit="save"
  >
    <UFieldGroup v-if="!rule" class="w-full">
      <UButton
        v-for="type in ['expense', 'income'] as const"
        :key="type"
        block
        color="neutral"
        :variant="form.type === type ? 'solid' : 'outline'"
        :aria-pressed="form.type === type"
        class="flex-1"
        @click="form.type = type"
      >
        {{ t(type === 'expense' ? 'schedule.payment' : 'schedule.income') }}
      </UButton>
    </UFieldGroup>
    <UFormField :label="t('schedule.name')" name="name">
      <UInput
        v-model="form.name"
        :maxlength="120"
        :placeholder="t('schedule.namePlaceholder')"
        autofocus
      />
    </UFormField>
    <UFormField :label="t('schedule.amount')" name="amount">
      <MoneyInput
        v-model="form.amount"
        :currency="accountsById.get(form.accountId ?? '')?.currency"
      />
    </UFormField>
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField :label="t('schedule.account')" name="accountId">
        <USelect
          v-model="form.accountId"
          :items="accountItems"
          :placeholder="t('schedule.choose')"
        />
      </UFormField>
      <UFormField :label="t('schedule.category')" name="categoryId">
        <USelect
          v-model="form.categoryId"
          :items="categoryItems"
          :placeholder="t('schedule.choose')"
        />
      </UFormField>
      <UFormField :label="t('schedule.repeats')" name="frequency">
        <USelect v-model="form.frequency" :items="frequencyItems" />
      </UFormField>
      <UFormField :label="t(`schedule.everyHowMany.${form.frequency}`)" name="interval">
        <UInput v-model.number="form.interval" type="number" min="1" max="52" />
      </UFormField>
      <UFormField :label="t('schedule.first')" name="startDate">
        <UInput v-model="form.startDate" type="date" />
      </UFormField>
      <UFormField :label="t('schedule.end')" name="endDate" :help="t('schedule.optional')">
        <UInput v-model="form.endDate" type="date" />
      </UFormField>
    </div>
    <p v-if="backfill" role="status" class="rounded-md bg-elevated px-3 py-2 text-[13px]">
      {{ t('schedule.backfill', { count: backfill }) }}
    </p>
    <UCheckbox
      v-if="form.type === 'expense'"
      v-model="form.isSubscription"
      :label="t('schedule.isSubscription')"
    />
    <UFormField :label="t('schedule.notes')" name="notes">
      <UTextarea v-model="form.notes" :rows="2" :maxlength="1000" />
    </UFormField>
  </FormDialog>
</template>
