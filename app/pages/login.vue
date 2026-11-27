<script setup lang="ts">
import type { z } from 'zod'
import { loginSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
const { t } = useLanguage()
const { localized } = useErrorText()
useHead({ title: () => t('auth.signInTitle') })

const route = useRoute()
const { isConfigured, leaveDemo } = useAppMode()
const client = useSupabaseClient()
const user = useSupabaseUser()
const state = reactive({ email: '', password: '' })
const pending = ref(false)
const message = ref('')

async function submit(event: { data: z.output<typeof loginSchema> }) {
  if (!isConfigured) return
  pending.value = true
  message.value = ''
  try {
    const { error } = await client.auth.signInWithPassword(event.data)
    if (error) throw error
    const { data } = await client.auth.getClaims()
    user.value = data?.claims ?? null
    leaveDemo()
    // Only ever return to a page inside the app.
    const target = String(route.query.redirect ?? '')
    await navigateTo(/^\/app(?:[/?#]|$)/.test(target) ? target : '/app')
  } catch (error) {
    message.value = errorMessage(error)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AuthCard :title="t('auth.signInTitle')" :description="t('auth.welcome')">
    <SetupNotice v-if="!isConfigured" />
    <UForm
      :schema="localized(loginSchema)"
      :state="state"
      :disabled="!isConfigured"
      class="space-y-4"
      @submit="submit"
    >
      <AuthMessage :message="message" />
      <UFormField :label="t('auth.email')" name="email">
        <UInput v-model="state.email" type="email" autocomplete="email" size="lg" />
      </UFormField>
      <UFormField :label="t('auth.password')" name="password">
        <template #hint>
          <NuxtLink
            to="/forgot-password"
            class="rounded text-[13px] font-medium text-primary hover:underline"
            >{{ t('auth.forgot') }}</NuxtLink
          >
        </template>
        <PasswordInput v-model="state.password" autocomplete="current-password" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending" :disabled="!isConfigured">{{
        t('auth.signInTitle')
      }}</UButton>
    </UForm>
    <template #footer>
      {{ t('auth.newHere') }}
      <NuxtLink to="/register" class="rounded font-medium text-primary hover:underline">{{
        t('auth.createAccount')
      }}</NuxtLink>
    </template>
  </AuthCard>
</template>
