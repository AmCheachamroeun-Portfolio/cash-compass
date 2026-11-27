<script setup lang="ts">
import type { z } from 'zod'
import { forgotSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Reset your password' })

const { isConfigured } = useAppMode()
const client = useSupabaseClient()
const siteUrl = useRuntimeConfig().public.siteUrl
const state = reactive({ email: '' })
const pending = ref(false)
const message = ref('')
const sent = ref(false)

async function submit(event: { data: z.output<typeof forgotSchema> }) {
  if (!isConfigured) return
  pending.value = true
  message.value = ''
  try {
    const { error } = await client.auth.resetPasswordForEmail(event.data.email, {
      redirectTo: `${siteUrl}/reset-password`,
    })
    if (error) throw error
    sent.value = true
  } catch (error) {
    message.value = errorMessage(error)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthCard
    v-if="sent"
    title="Check your email"
    description="If an account uses that address, a reset link is on its way."
  >
    <p class="text-sm text-muted">Open the link in this browser to choose a new password.</p>
    <UButton to="/login" color="neutral" variant="outline" block class="mt-5"
      >Back to sign in</UButton
    >
  </AuthCard>
  <AuthCard
    v-else
    title="Reset your password"
    description="We will email you a link to choose a new one."
  >
    <SetupNotice v-if="!isConfigured" />
    <UForm
      :schema="forgotSchema"
      :state="state"
      :disabled="!isConfigured"
      class="space-y-4"
      @submit="submit"
    >
      <AuthMessage :message="message" />
      <UFormField label="Email" name="email">
        <UInput v-model="state.email" type="email" autocomplete="email" size="lg" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending" :disabled="!isConfigured"
        >Send reset link</UButton
      >
    </UForm>
    <template #footer>
      <NuxtLink to="/login" class="rounded font-medium text-primary hover:underline"
        >Back to sign in</NuxtLink
      >
    </template>
  </AuthCard>
</template>
