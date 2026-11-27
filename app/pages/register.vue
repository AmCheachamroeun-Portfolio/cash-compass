<script setup lang="ts">
import type { z } from 'zod'
import { registerSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Create account' })

const { isConfigured, leaveDemo } = useAppMode()
const client = useSupabaseClient()
const user = useSupabaseUser()
const siteUrl = useRuntimeConfig().public.siteUrl
const state = reactive({ displayName: '', email: '', password: '' })
const pending = ref(false)
const message = ref('')
const sentTo = ref('')

async function submit(event: { data: z.output<typeof registerSchema> }) {
  if (!isConfigured) return
  pending.value = true
  message.value = ''
  try {
    const { email, password, displayName } = event.data
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${siteUrl}/confirm`, data: { display_name: displayName } },
    })
    if (error) throw error
    // With email confirmation switched off, a session arrives immediately.
    if (data.session) {
      const { data: claims } = await client.auth.getClaims()
      user.value = claims?.claims ?? null
      leaveDemo()
      await navigateTo('/onboarding')
    } else {
      sentTo.value = email
    }
  } catch (error) {
    message.value = errorMessage(error)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthCard
    v-if="sentTo"
    title="Check your email"
    :description="`If ${sentTo} can be registered, a confirmation link is on its way.`"
  >
    <p class="text-sm text-muted">
      Open the link in this browser to finish setting up your account.
    </p>
    <UButton to="/login" color="neutral" variant="outline" block class="mt-5"
      >Back to sign in</UButton
    >
  </AuthCard>
  <AuthCard v-else title="Create your account" description="Your records are private to you.">
    <SetupNotice v-if="!isConfigured" />
    <UForm
      :schema="registerSchema"
      :state="state"
      :disabled="!isConfigured"
      class="space-y-4"
      @submit="submit"
    >
      <AuthMessage :message="message" />
      <UFormField label="Your name" name="displayName">
        <UInput v-model="state.displayName" autocomplete="name" :maxlength="60" size="lg" />
      </UFormField>
      <UFormField label="Email" name="email">
        <UInput v-model="state.email" type="email" autocomplete="email" size="lg" />
      </UFormField>
      <UFormField
        label="Password"
        name="password"
        help="At least 8 characters, with a letter and a number."
      >
        <PasswordInput v-model="state.password" autocomplete="new-password" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending" :disabled="!isConfigured"
        >Create account</UButton
      >
    </UForm>
    <template #footer>
      Already registered?
      <NuxtLink to="/login" class="rounded font-medium text-primary hover:underline"
        >Sign in</NuxtLink
      >
    </template>
  </AuthCard>
</template>
