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
const { t } = useLanguage()
const types = computed(() =>
  ACCOUNT_TYPES.map((type) => ({
    value: type.value,
    label: t(`accountType.${type.value}`),
    icon: `i-lucide-${type.icon}`,
  })),
)
const currencies = computed(() =>
  CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} · ${t(`currencyName.${c.code}`)}` })),
)
const field = (name: string) => props.prefix + name

function setType(type: AccountDraft['type']) {
  const before = ACCOUNT_TYPES.find((item) => item.value === form.value.type)
  const after = ACCOUNT_TYPES.find((item) => item.value === type)!
  // Keep a custom icon; follow the type otherwise.
  if (form.value.icon === before?.icon) form.value.icon = after.icon
  form.value.type = type
}
</script>

<template>
  <UFormField :label="t('account.name')" :name="field('name')">
    <UInput
      v-model="form.name"
      :maxlength="60"
      :placeholder="t('account.namePlaceholder')"
      autofocus
    />
  </UFormField>
  <div class="grid gap-4 sm:grid-cols-2">
    <UFormField :label="t('account.type')" :name="field('type')">
      <USelect :model-value="form.type" :items="types" @update:model-value="setType($event)" />
    </UFormField>
    <UFormField
      :label="t('account.currency')"
      :name="field('currency')"
      :help="lockCurrency ? t('account.currencyLocked') : undefined"
    >
      <USelect v-model="form.currency" :items="currencies" :disabled="lockCurrency" />
    </UFormField>
  </div>
  <UFormField
    :label="t(owed ? 'account.owedStart' : 'account.startingBalance')"
    :name="field('initialBalance')"
    :help="t(owed ? 'account.owedHelp' : 'account.balanceHelp')"
  >
    <MoneyInput v-model="form.balance" :currency="form.currency" />
  </UFormField>
  <AppearancePicker v-if="showAppearance" v-model:icon="form.icon" v-model:color="form.color" />
</template>
