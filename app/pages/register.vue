<script setup lang="ts">
import type { z } from 'zod'
import { registerSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
const { t } = useLanguage()
const { localized } = useErrorText()
useHead({ title: () => t('auth.registerTitle') })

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
    :title="t('auth.checkEmail')"
    :description="t('auth.confirmSent', { email: sentTo })"
  >
    <p class="text-sm text-muted">
      {{ t('auth.openToFinish') }}
    </p>
    <UButton to="/login" color="neutral" variant="outline" block class="mt-5">{{
      t('auth.backToSignIn')
    }}</UButton>
  </AuthCard>
  <AuthCard v-else :title="t('auth.createTitle')" :description="t('auth.createHint')">
    <SetupNotice v-if="!isConfigured" />
    <UForm
      :schema="localized(registerSchema)"
      :state="state"
      :disabled="!isConfigured"
      class="space-y-4"
      @submit="submit"
    >
      <AuthMessage :message="message" />
      <UFormField :label="t('auth.yourName')" name="displayName">
        <UInput v-model="state.displayName" autocomplete="name" :maxlength="60" size="lg" />
      </UFormField>
      <UFormField :label="t('auth.email')" name="email">
        <UInput v-model="state.email" type="email" autocomplete="email" size="lg" />
      </UFormField>
      <UFormField :label="t('auth.password')" name="password" :help="t('auth.passwordHint')">
        <PasswordInput v-model="state.password" autocomplete="new-password" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending" :disabled="!isConfigured">{{
        t('auth.createButton')
      }}</UButton>
    </UForm>
    <template #footer>
      {{ t('auth.registered') }}
      <NuxtLink to="/login" class="rounded font-medium text-primary hover:underline">{{
        t('auth.signInTitle')
      }}</NuxtLink>
    </template>
  </AuthCard>
</template>
