<script setup lang="ts">
import { LANGUAGES } from '#shared/i18n'

const { t, language, setLanguage } = useLanguage()
const items = computed(() =>
  LANGUAGES.map((item) => ({
    // Each language is named in its own script so it can be found from either.
    label: item.name,
    lang: item.code,
    type: 'checkbox' as const,
    checked: language.value === item.code,
    onSelect: () => setLanguage(item.code),
  })),
)
</script>

<template>
  <ClientOnly>
    <UDropdownMenu :items="items" :content="{ align: 'end' }">
      <UButton
        icon="i-lucide-languages"
        color="neutral"
        variant="ghost"
        :aria-label="t('ui.language')"
      />
    </UDropdownMenu>
    <template #fallback><span class="block size-8" /></template>
  </ClientOnly>
</template>
