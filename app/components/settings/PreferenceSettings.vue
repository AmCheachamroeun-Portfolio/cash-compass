<script setup lang="ts">
import { CURRENCIES, DATE_FORMATS } from '#shared/finance/constants'
import { formatDate } from '#shared/finance/dates'
import { isLanguage, LANGUAGES } from '#shared/i18n'
import { preferencesSchema, type PreferencesInput } from '#shared/schemas'

const { t, language, setLanguage } = useLanguage()
const { localized } = useErrorText()
const { store, data } = useWorkspace()
const colorMode = useColorMode()
const { pending, run } = useAction()
const form = reactive({
  ...data.value.preferences,
  defaultMonthlyBudget: data.value.preferences.defaultMonthlyBudget ?? '',
})
watch(
  () => data.value.preferences.theme,
  (theme) => (form.theme = theme),
)
const themes = computed(() => [
  { value: 'system', label: t('settings.matchDevice') },
  { value: 'light', label: t('ui.light') },
  { value: 'dark', label: t('ui.dark') },
])
const currencies = computed(() =>
  CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${t(`currencyName.${c.code}`)}` })),
)
/** Each choice is shown as the same example date, written that way. */
const formats = computed(() =>
  DATE_FORMATS.map((f) => ({
    value: f.value,
    label: formatDate('2026-11-27', f.value, 'pattern', language.value),
  })),
)
const languages = LANGUAGES.map((item) => ({ value: item.code, label: item.name }))
const chooseLanguage = (value: unknown) => {
  if (isLanguage(value)) setLanguage(value)
}

async function save(event: { data: PreferencesInput }) {
  const done = await run(
    () => store.mutate((repo) => repo.updatePreferences(event.data)),
    t('settings.preferencesSaved'),
  )
  if (done) colorMode.preference = event.data.theme
}
</script>

<template>
  <Panel :title="t('settings.preferences')" :description="t('settings.preferencesHint')">
    <UFormField
      :label="t('ui.language')"
      :help="t('settings.languageHint')"
      class="mb-4 max-w-sm border-b border-muted pb-4"
    >
      <USelect
        :model-value="language"
        :items="languages"
        class="w-full"
        @update:model-value="chooseLanguage"
      />
    </UFormField>
    <UForm
      :schema="localized(preferencesSchema)"
      :state="form"
      class="max-w-sm space-y-4"
      @submit="save"
    >
      <UFormField
        :label="t('settings.reportingCurrency')"
        name="currency"
        :help="t('settings.reportingCurrencyHint')"
      >
        <USelect v-model="form.currency" :items="currencies" />
      </UFormField>
      <UFormField :label="t('settings.appearance')" name="theme">
        <USelect v-model="form.theme" :items="themes" />
      </UFormField>
      <UFormField :label="t('settings.dateFormat')" name="dateFormat">
        <USelect v-model="form.dateFormat" :items="formats" />
      </UFormField>
      <UFormField
        :label="t('settings.usualBudget')"
        name="defaultMonthlyBudget"
        :help="t('settings.usualBudgetHint')"
      >
        <MoneyInput v-model="form.defaultMonthlyBudget" :currency="form.currency" />
      </UFormField>
      <UButton type="submit" :loading="pending">{{ t('settings.savePreferences') }}</UButton>
    </UForm>
  </Panel>
</template>
