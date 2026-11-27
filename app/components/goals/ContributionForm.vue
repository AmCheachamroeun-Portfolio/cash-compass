<script setup lang="ts">
import { todayISO } from '#shared/finance/dates'
import type { GoalProgress } from '#shared/finance/savings'
import { contributionSchema, type ContributionInput } from '#shared/schemas'
import type { Contribution } from '#shared/types/domain'

const props = defineProps<{ progress: GoalProgress; kind: Contribution['kind'] }>()
const emit = defineEmits<{ close: [] }>()
const { store, money } = useWorkspace()
const { t } = useLanguage()
const { pending, run } = useAction()
const withdrawal = props.kind === 'withdrawal'
const form = reactive({
  goalId: props.progress.goal.id,
  kind: props.kind,
  amount: '',
  date: todayISO(),
  note: '',
})
const open = computed({ get: () => true, set: () => emit('close') })

async function save(input: ContributionInput) {
  const done = await run(
    () => store.mutate((repo) => repo.addContribution(input)),
    t(withdrawal ? 'goals.withdrawn' : 'goals.contributed'),
  )
  if (done) emit('close')
}
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="t(withdrawal ? 'goals.withdrawFrom' : 'goals.addTo', { name: progress.goal.name })"
    :description="t('goals.currently', { amount: money(progress.saved, progress.goal.currency) })"
    :schema="contributionSchema"
    :state="form"
    :submit-label="t(withdrawal ? 'goals.withdraw' : 'goals.addMoney')"
    :pending="pending"
    @submit="save"
  >
    <UFormField :label="t('goals.amount')" name="amount">
      <MoneyInput v-model="form.amount" :currency="progress.goal.currency" large autofocus />
    </UFormField>
    <UFormField :label="t('goals.date')" name="date">
      <UInput v-model="form.date" type="date" />
    </UFormField>
    <UFormField :label="t('goals.note')" name="note">
      <UInput v-model="form.note" :maxlength="200" :placeholder="t('goals.optional')" />
    </UFormField>
  </FormDialog>
</template>
