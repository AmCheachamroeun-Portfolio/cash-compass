<script setup lang="ts">
import { CURRENCIES, type ICON_KEYS } from '#shared/finance/constants'
import { goalSchema, type GoalInput } from '#shared/schemas'
import type { SavingsGoal } from '#shared/types/domain'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ goal: SavingsGoal | null }>()
const { store, data, currency } = useWorkspace()
const { pending, run } = useAction()
const { t } = useLanguage()
const form = reactive({
  name: props.goal?.name ?? '',
  targetAmount: props.goal?.targetAmount ?? '',
  initialAmount: props.goal?.initialAmount ?? '0',
  currency: props.goal?.currency ?? currency.value,
  targetDate: props.goal?.targetDate ?? '',
  icon: (props.goal?.icon ?? 'target') as (typeof ICON_KEYS)[number],
  color: props.goal?.color ?? ('pine' as const),
})
const locked = computed(() => data.value.contributions.some((c) => c.goalId === props.goal?.id))
const currencies = CURRENCIES.map((c) => ({ value: c.code, label: c.code }))

async function save(input: GoalInput) {
  const done = await run(
    () => store.mutate((repo) => repo.saveGoal(input, props.goal?.id)),
    t(props.goal ? 'goals.updated' : 'goals.created'),
  )
  if (done) open.value = false
}
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="t(goal ? 'goals.edit' : 'goals.newTitle')"
    :schema="goalSchema"
    :state="form"
    :submit-label="t(goal ? 'ui.saveChanges' : 'goals.create')"
    :pending="pending"
    @submit="save"
  >
    <UFormField :label="t('goals.name')" name="name">
      <UInput
        v-model="form.name"
        :maxlength="60"
        :placeholder="t('goals.namePlaceholder')"
        autofocus
      />
    </UFormField>
    <div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
      <UFormField :label="t('goals.target')" name="targetAmount">
        <MoneyInput v-model="form.targetAmount" :currency="form.currency" />
      </UFormField>
      <UFormField :label="t('goals.currency')" name="currency">
        <USelect v-model="form.currency" :items="currencies" :disabled="locked" />
      </UFormField>
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField :label="t('goals.already')" name="initialAmount" :help="t('goals.alreadyHelp')">
        <MoneyInput v-model="form.initialAmount" :currency="form.currency" />
      </UFormField>
      <UFormField :label="t('goals.targetDate')" name="targetDate" :help="t('goals.optional')">
        <UInput v-model="form.targetDate" type="date" />
      </UFormField>
    </div>
    <AppearancePicker v-model:icon="form.icon" v-model:color="form.color" />
  </FormDialog>
</template>
