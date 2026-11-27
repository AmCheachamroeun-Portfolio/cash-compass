<script setup lang="ts">
import type { z } from 'zod'
import { resetSchema } from '#shared/schemas'

definePageMeta({ layout: 'auth' })
const { t } = useLanguage()
const { localized } = useErrorText()
useHead({ title: () => t('auth.chooseTitle') })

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
    toast.add({ title: t('auth.updated'), icon: 'i-lucide-check', color: 'neutral' })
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
  <AuthCard :title="t('auth.chooseTitle')">
    <SetupNotice v-if="link === 'unconfigured'" />
    <LoadingRows v-else-if="link === 'checking'" :rows="2" />
    <template v-else-if="link === 'invalid'">
      <p class="text-sm text-muted">
        {{ t('auth.linkInvalid') }}
      </p>
      <UButton to="/forgot-password" block class="mt-5">{{ t('auth.requestLink') }}</UButton>
    </template>
    <UForm
      v-else
      :schema="localized(resetSchema)"
      :state="state"
      class="space-y-4"
      @submit="submit"
    >
      <AuthMessage :message="message" />
      <UFormField :label="t('auth.newPassword')" name="password" :help="t('auth.passwordHint')">
        <PasswordInput v-model="state.password" autocomplete="new-password" />
      </UFormField>
      <UFormField :label="t('auth.repeatPassword')" name="confirm">
        <PasswordInput v-model="state.confirm" autocomplete="new-password" />
      </UFormField>
      <UButton type="submit" block size="lg" :loading="pending">{{ t('auth.update') }}</UButton>
    </UForm>
  </AuthCard>
</template>
