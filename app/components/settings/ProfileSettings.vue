<script setup lang="ts">
import { profileSchema, type ProfileInput } from '#shared/schemas'

const { t } = useLanguage()
const { localized } = useErrorText()
const { store, data } = useWorkspace()
const { isDemo } = useAppMode()
const { pending, run } = useAction()
const form = reactive({ displayName: data.value.profile.displayName })

const save = (event: { data: ProfileInput }) =>
  run(() => store.mutate((repo) => repo.updateProfile(event.data)), t('settings.profileSaved'))
</script>

<template>
  <Panel :title="t('settings.profile')" :description="t('settings.profileHint')">
    <UForm
      :schema="localized(profileSchema)"
      :state="form"
      class="max-w-sm space-y-4"
      @submit="save"
    >
      <UFormField :label="t('settings.displayName')" name="displayName">
        <UInput v-model="form.displayName" :maxlength="60" autocomplete="name" />
      </UFormField>
      <UFormField
        :label="t('settings.email')"
        :help="t(isDemo ? 'settings.demoEmail' : 'settings.emailHint')"
      >
        <UInput :model-value="data.profile.email" disabled />
      </UFormField>
      <UButton type="submit" :loading="pending">{{ t('settings.saveProfile') }}</UButton>
    </UForm>
  </Panel>
</template>
