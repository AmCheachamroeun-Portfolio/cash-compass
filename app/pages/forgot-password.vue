<script setup lang="ts">
import type { z } from 'zod'
import { forgotSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
const { t } = useLanguage()
const { localized } = useErrorText()
useHead({ title: () => t('auth.resetTitle') })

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
  <AuthCard v-if="sent" :title="t('auth.checkEmail')" :description="t('auth.resetSent')">
    <p class="text-sm text-muted">{{ t('auth.openToChoose') }}</p>
    <UButton to="/login" color="neutral" variant="outline" block class="mt-5">{{
      t('auth.backToSignIn')
    }}</UButton>
  </AuthCard>
  <AuthCard v-else :title="t('auth.resetTitle')" :description="t('auth.resetHint')">
    <SetupNotice v-if="!isConfigured" />
    <UForm
      :schema="localized(forgotSchema)"
      :state="state"
      :disabled="!isConfigured"
      class="space-y-4"
      @submit="submit"
    >
      <AuthMessage :message="message" />
      <UFormField :label="t('auth.email')" name="email">
        <UInput v-model="state.email" type="email" autocomplete="email" size="lg" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending" :disabled="!isConfigured">{{
        t('auth.sendLink')
      }}</UButton>
    </UForm>
    <template #footer>
      <NuxtLink to="/login" class="rounded font-medium text-primary hover:underline">{{
        t('auth.backToSignIn')
      }}</NuxtLink>
    </template>
  </AuthCard>
</template>
