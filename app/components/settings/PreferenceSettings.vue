<script setup lang="ts">
import { CURRENCIES, DATE_FORMATS } from '#shared/finance/constants'
import { preferencesSchema, type PreferencesInput } from '#shared/schemas'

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
const themes = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]
const currencies = CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
const formats = DATE_FORMATS.map((f) => ({ value: f.value, label: f.label }))

async function save(event: { data: PreferencesInput }) {
  const done = await run(
    () => store.mutate((repo) => repo.updatePreferences(event.data)),
    'Preferences saved',
  )
  if (done) colorMode.preference = event.data.theme
}
</script>

<template>
  <Panel title="Preferences" description="Currency, appearance and dates.">
    <UForm :schema="preferencesSchema" :state="form" class="max-w-sm space-y-4" @submit="save">
      <UFormField
        label="Reporting currency"
        name="currency"
        help="Totals and charts are converted into this currency."
      >
        <USelect v-model="form.currency" :items="currencies" />
      </UFormField>
      <UFormField label="Appearance" name="theme">
        <USelect v-model="form.theme" :items="themes" />
      </UFormField>
      <UFormField label="Date format" name="dateFormat">
        <USelect v-model="form.dateFormat" :items="formats" />
      </UFormField>
      <UFormField
        label="Usual monthly budget"
        name="defaultMonthlyBudget"
        help="Optional. Suggested when a month has no budget yet."
      >
        <MoneyInput v-model="form.defaultMonthlyBudget" :currency="form.currency" />
      </UFormField>
      <UButton type="submit" :loading="pending">Save preferences</UButton>
    </UForm>
  </Panel>
</template>
