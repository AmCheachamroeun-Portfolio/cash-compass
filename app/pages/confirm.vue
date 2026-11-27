<script setup lang="ts">
definePageMeta({ layout: 'auth' })
useHead({ title: 'Confirming your email' })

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
  <AuthCard :title="link === 'invalid' ? 'Sign in to continue' : 'Confirming your email'">
    <SetupNotice v-if="link === 'unconfigured'" />
    <template v-else-if="link === 'invalid'">
      <p class="text-sm text-muted">
        We could not sign you in automatically. If the link opened in a different browser, your
        email may already be confirmed.
      </p>
      <UButton to="/login" block class="mt-5">Go to sign in</UButton>
    </template>
    <div v-else role="status">
      <LoadingRows :rows="2" />
    </div>
  </AuthCard>
</template>
