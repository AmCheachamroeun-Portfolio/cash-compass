<script setup lang="ts">
import { z } from 'zod'
import { DomainError } from '#shared/finance/errors'
import { deleteAccountSchema, resetSchema } from '#shared/schemas'

const { t } = useLanguage()
const { localized } = useErrorText()
const { data } = useWorkspace()
const { isDemo } = useAppMode()
const password = useAction()
const removal = useAction()

const passwordForm = reactive({ current: '', password: '', confirm: '' })
const passwordSchema = resetSchema.and(
  z.object({ current: z.string().min(1, 'Enter your current password') }),
)
const deleting = ref(false)
const deleteForm = reactive({ confirmation: '', password: '' })
watch(deleting, () => Object.assign(deleteForm, { confirmation: '', password: '' }))

const changePassword = () =>
  password.run(async () => {
    const client = useSupabaseClient()
    const check = await client.auth.signInWithPassword({
      email: data.value.profile.email,
      password: passwordForm.current,
    })
    if (check.error) throw new DomainError('Your current password is not correct.')
    const { error } = await client.auth.updateUser({ password: passwordForm.password })
    if (error) throw error
    Object.assign(passwordForm, { current: '', password: '', confirm: '' })
  }, t('securityAdmin.changed'))

function deleteAccount() {
  const signOut = useSignOut()
  return removal.run(async () => {
    await $fetch('/api/me', { method: 'DELETE', body: { ...deleteForm } })
    await signOut({ to: '/', localOnly: true })
  }, t('securityAdmin.deleted'))
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="isDemo" class="panel">
      <EmptyState
        icon="i-lucide-lock"
        :title="t('securityAdmin.demoTitle')"
        :description="t('securityAdmin.demoHint')"
      />
    </div>
    <template v-else>
      <Panel :title="t('securityAdmin.password')">
        <UForm
          :schema="localized(passwordSchema)"
          :state="passwordForm"
          class="max-w-sm space-y-4"
          @submit="changePassword"
        >
          <UFormField :label="t('securityAdmin.current')" name="current">
            <PasswordInput v-model="passwordForm.current" autocomplete="current-password" />
          </UFormField>
          <UFormField
            :label="t('securityAdmin.new')"
            name="password"
            :help="t('auth.passwordHint')"
          >
            <PasswordInput v-model="passwordForm.password" autocomplete="new-password" />
          </UFormField>
          <UFormField :label="t('securityAdmin.repeat')" name="confirm">
            <PasswordInput v-model="passwordForm.confirm" autocomplete="new-password" />
          </UFormField>
          <UButton type="submit" :loading="password.pending.value">{{
            t('securityAdmin.change')
          }}</UButton>
        </UForm>
      </Panel>
      <Panel :title="t('securityAdmin.deleteTitle')" :description="t('securityAdmin.deleteHint')">
        <UButton color="error" variant="outline" @click="deleting = true">{{
          t('securityAdmin.deleteOpen')
        }}</UButton>
      </Panel>
      <FormDialog
        v-model:open="deleting"
        :title="t('securityAdmin.dialogTitle')"
        :description="t('securityAdmin.dialogHint')"
        :schema="deleteAccountSchema"
        :state="deleteForm"
        :submit-label="t('securityAdmin.confirmDelete')"
        destructive
        :pending="removal.pending.value"
        @submit="deleteAccount"
      >
        <UFormField :label="t('securityAdmin.typeDelete')" name="confirmation">
          <UInput v-model="deleteForm.confirmation" autocomplete="off" />
        </UFormField>
        <UFormField :label="t('securityAdmin.password')" name="password">
          <PasswordInput v-model="deleteForm.password" autocomplete="current-password" />
        </UFormField>
      </FormDialog>
    </template>
  </div>
</template>
