<script setup lang="ts">
import { accountSchema } from '#shared/schemas'
import type { Account } from '#shared/types/domain'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ account?: Account | null }>()
const { store, data, currency } = useWorkspace()
const { pending, run } = useAction()
const form = ref(accountDraft(currency.value))
const { t } = useLanguage()
const { say } = useErrorText()

watch(
  open,
  (value) => {
    if (value) form.value = accountDraft(currency.value, props.account ?? undefined)
  },
  { immediate: true },
)

const used = computed(
  () =>
    !!props.account &&
    (store.ledger.some(
      (item) => item.accountId === props.account!.id || item.toAccountId === props.account!.id,
    ) ||
      data.value.accounts.find((a) => a.id === props.account!.id)?.balance !==
        props.account.initialBalance),
)

function validate() {
  const parsed = accountSchema.safeParse(accountPayload(form.value))
  return parsed.success
    ? []
    : parsed.error.issues.map((i) => ({ name: String(i.path[0]), message: say(i.message) }))
}

async function submit() {
  const input = accountSchema.parse(accountPayload(form.value))
  const done = await run(
    () => store.mutate((repo) => repo.saveAccount(input, props.account?.id)),
    t(props.account ? 'account.updated' : 'account.added'),
  )
  if (done) open.value = false
}
</script>

<template>
  <UModal v-model:open="open" :title="t(account ? 'account.edit' : 'account.new')">
    <template #body>
      <UForm
        id="account-form"
        :state="form"
        :validate="validate"
        class="space-y-4"
        @submit="submit"
      >
        <AccountFields v-model="form" :lock-currency="used" />
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="open = false">{{
          t('ui.cancel')
        }}</UButton>
        <UButton type="submit" form="account-form" :loading="pending">{{
          t(account ? 'ui.saveChanges' : 'account.add')
        }}</UButton>
      </div>
    </template>
  </UModal>
</template>
