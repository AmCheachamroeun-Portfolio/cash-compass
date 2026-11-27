<script setup lang="ts">
import type { z } from 'zod'
import { resetSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Choose a new password' })

const link = useAuthLink()
const client = useSupabaseClient()
const { leaveDemo } = useAppMode()
const toast = useToast()
const state = reactive({ password: '', confirm: '' })
const pending = ref(false)
const message = ref('')

async function submit(event: { data: z.output<typeof resetSchema> }) {
  pending.value = true
  message.value = ''
  try {
    const { error } = await client.auth.updateUser({ password: event.data.password })
    if (error) throw error
    toast.add({ title: 'Password updated', icon: 'i-lucide-check', color: 'neutral' })
    leaveDemo()
    await navigateTo('/app')
  } catch (error) {
    message.value = errorMessage(error)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthCard title="Choose a new password">
    <SetupNotice v-if="link === 'unconfigured'" />
    <LoadingRows v-else-if="link === 'checking'" :rows="2" />
    <template v-else-if="link === 'invalid'">
      <p class="text-sm text-muted">
        This reset link is invalid or has expired. Request a new one and open it in the same
        browser.
      </p>
      <UButton to="/forgot-password" block class="mt-5">Request a new link</UButton>
    </template>
    <UForm v-else :schema="resetSchema" :state="state" class="space-y-4" @submit="submit">
      <AuthMessage :message="message" />
      <UFormField
        label="New password"
        name="password"
        help="At least 8 characters, with a letter and a number."
      >
        <PasswordInput v-model="state.password" autocomplete="new-password" />
      </UFormField>
      <UFormField label="Repeat new password" name="confirm">
        <PasswordInput v-model="state.confirm" autocomplete="new-password" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending">Update password</UButton>
    </UForm>
  </AuthCard>
</template>
