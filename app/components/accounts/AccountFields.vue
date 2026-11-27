<script setup lang="ts">
import { ACCOUNT_TYPES, CURRENCIES } from '#shared/finance/constants'
import { isLiability } from '#shared/finance/ledger'
import type { AccountDraft } from '~/utils/accounts'

/** Shared by the account form and onboarding. `prefix` matches nested form paths. */
const form = defineModel<AccountDraft>({ required: true })
const props = withDefaults(
  defineProps<{ prefix?: string; lockCurrency?: boolean; showAppearance?: boolean }>(),
  { prefix: '', showAppearance: true },
)
const owed = computed(() => isLiability(form.value))
const types = ACCOUNT_TYPES.map((t) => ({
  value: t.value,
  label: t.label,
  icon: `i-lucide-${t.icon}`,
}))
const currencies = CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
const field = (name: string) => props.prefix + name

function setType(type: AccountDraft['type']) {
  const before = ACCOUNT_TYPES.find((t) => t.value === form.value.type)
  const after = ACCOUNT_TYPES.find((t) => t.value === type)!
  // Keep a custom icon; follow the type otherwise.
  if (form.value.icon === before?.icon) form.value.icon = after.icon
  form.value.type = type
}
</script>

<template>
  <UFormField label="Account name" :name="field('name')">
    <UInput v-model="form.name" :maxlength="60" placeholder="Everyday account" autofocus />
  </UFormField>
  <div class="grid gap-4 sm:grid-cols-2">
    <UFormField label="Type" :name="field('type')">
      <USelect :model-value="form.type" :items="types" @update:model-value="setType($event)" />
    </UFormField>
    <UFormField
      label="Currency"
      :name="field('currency')"
      :help="lockCurrency ? 'Fixed once there are transactions.' : undefined"
    >
      <USelect v-model="form.currency" :items="currencies" :disabled="lockCurrency" />
    </UFormField>
  </div>
  <UFormField
    :label="owed ? 'Amount owed at the start' : 'Starting balance'"
    :name="field('initialBalance')"
    :help="
      owed
        ? 'What you owed before the first transaction you record.'
        : 'The balance before the first transaction you record.'
    "
  >
    <MoneyInput v-model="form.balance" :currency="form.currency" />
  </UFormField>
  <AppearancePicker v-if="showAppearance" v-model:icon="form.icon" v-model:color="form.color" />
</template>
