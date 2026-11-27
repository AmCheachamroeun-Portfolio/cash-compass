<script setup lang="ts">
import { z } from 'zod'
import { DomainError } from '#shared/finance/errors'
import { deleteAccountSchema, resetSchema } from '#shared/schemas'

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
  }, 'Password changed')

function deleteAccount() {
  const signOut = useSignOut()
  return removal.run(async () => {
    await $fetch('/api/me', { method: 'DELETE', body: { ...deleteForm } })
    await signOut({ to: '/', localOnly: true })
  }, 'Your account has been deleted')
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="isDemo" class="panel">
      <EmptyState
        icon="i-lucide-lock"
        title="Not available in the demo"
        description="Passwords and account deletion apply to signed-in accounts. The demo has neither."
      />
    </div>
    <template v-else>
      <Panel title="Password">
        <UForm
          :schema="passwordSchema"
          :state="passwordForm"
          class="max-w-sm space-y-4"
          @submit="changePassword"
        >
          <UFormField label="Current password" name="current">
            <PasswordInput v-model="passwordForm.current" autocomplete="current-password" />
          </UFormField>
          <UFormField
            label="New password"
            name="password"
            help="At least 8 characters, with a letter and a number."
          >
            <PasswordInput v-model="passwordForm.password" autocomplete="new-password" />
          </UFormField>
          <UFormField label="Repeat new password" name="confirm">
            <PasswordInput v-model="passwordForm.confirm" autocomplete="new-password" />
          </UFormField>
          <UButton type="submit" :loading="password.pending.value">Change password</UButton>
        </UForm>
      </Panel>
      <Panel
        title="Delete account"
        description="Permanently removes your profile, every financial record and all receipts."
      >
        <UButton color="error" variant="outline" @click="deleting = true">Delete account…</UButton>
      </Panel>
      <FormDialog
        v-model:open="deleting"
        title="Delete your account"
        description="This cannot be undone. Export your data first if you want a copy."
        :schema="deleteAccountSchema"
        :state="deleteForm"
        submit-label="Delete permanently"
        destructive
        :pending="removal.pending.value"
        @submit="deleteAccount"
      >
        <UFormField label="Type DELETE to confirm" name="confirmation">
          <UInput v-model="deleteForm.confirmation" autocomplete="off" />
        </UFormField>
        <UFormField label="Password" name="password">
          <PasswordInput v-model="deleteForm.password" autocomplete="current-password" />
        </UFormField>
      </FormDialog>
    </template>
  </div>
</template>
