<script setup lang="ts">
definePageMeta({ layout: 'auth' })
const { t } = useLanguage()
useHead({ title: () => t('auth.confirming') })

const link = useAuthLink()
const { leaveDemo } = useAppMode()
watch(link, async (state) => {
  if (state !== 'signed-in') return
  leaveDemo()
  // The app sends new accounts on to onboarding.
  await navigateTo('/app', { replace: true })
})
</script>

<template>
  <AuthCard :title="t(link === 'invalid' ? 'auth.toContinue' : 'auth.confirming')">
    <SetupNotice v-if="link === 'unconfigured'" />
    <template v-else-if="link === 'invalid'">
      <p class="text-sm text-muted">
        {{ t('auth.confirmFailed') }}
      </p>
      <UButton to="/login" block class="mt-5">{{ t('auth.goToSignIn') }}</UButton>
    </template>
    <div v-else role="status">
      <LoadingRows :rows="2" />
    </div>
  </AuthCard>
</template>
