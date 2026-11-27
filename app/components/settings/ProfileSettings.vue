<script setup lang="ts">
import { profileSchema, type ProfileInput } from '#shared/schemas'

const { store, data } = useWorkspace()
const { isDemo } = useAppMode()
const { pending, run } = useAction()
const form = reactive({ displayName: data.value.profile.displayName })

const save = (event: { data: ProfileInput }) =>
  run(() => store.mutate((repo) => repo.updateProfile(event.data)), 'Profile saved')
</script>

<template>
  <Panel title="Profile" description="How you appear in CashCompass.">
    <UForm :schema="profileSchema" :state="form" class="max-w-sm space-y-4" @submit="save">
      <UFormField label="Display name" name="displayName">
        <UInput v-model="form.displayName" :maxlength="60" autocomplete="name" />
      </UFormField>
      <UFormField
        label="Email"
        :help="isDemo ? 'The demo profile is fictional.' : 'Used to sign in.'"
      >
        <UInput :model-value="data.profile.email" disabled />
      </UFormField>
      <UButton type="submit" :loading="pending">Save profile</UButton>
    </UForm>
  </Panel>
</template>
