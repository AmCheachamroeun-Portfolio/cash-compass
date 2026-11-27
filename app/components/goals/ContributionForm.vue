<script setup lang="ts">
import { todayISO } from '#shared/finance/dates'
import { formatMoney } from '#shared/finance/money'
import type { GoalProgress } from '#shared/finance/savings'
import { contributionSchema, type ContributionInput } from '#shared/schemas'
import type { Contribution } from '#shared/types/domain'

const props = defineProps<{ progress: GoalProgress; kind: Contribution['kind'] }>()
const emit = defineEmits<{ close: [] }>()
const { store } = useWorkspace()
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
    withdrawal ? 'Withdrawal recorded' : 'Contribution recorded',
  )
  if (done) emit('close')
}
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="withdrawal ? `Withdraw from ${progress.goal.name}` : `Add to ${progress.goal.name}`"
    :description="`${formatMoney(progress.saved, progress.goal.currency)} currently set aside`"
    :schema="contributionSchema"
    :state="form"
    :submit-label="withdrawal ? 'Withdraw' : 'Add money'"
    :pending="pending"
    @submit="save"
  >
    <UFormField label="Amount" name="amount">
      <MoneyInput v-model="form.amount" :currency="progress.goal.currency" large autofocus />
    </UFormField>
    <UFormField label="Date" name="date">
      <UInput v-model="form.date" type="date" />
    </UFormField>
    <UFormField label="Note" name="note">
      <UInput v-model="form.note" :maxlength="200" placeholder="Optional" />
    </UFormField>
  </FormDialog>
</template>
