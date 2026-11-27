<script setup lang="ts">
import type { ThemePreference } from '#shared/types/domain'

const mode = useColorMode()
const store = useFinanceStore()

/** Applies at once, and is remembered with the workspace when one is open. */
async function choose(theme: ThemePreference) {
  mode.preference = theme
  const preferences = store.workspace?.preferences
  if (!preferences) return
  try {
    await store.mutate((repo) => repo.updatePreferences({ ...preferences, theme }))
  } catch {
    // The theme still applies on this device.
  }
}
const options: { value: ThemePreference; label: string; icon: string }[] = [
  { value: 'light', label: 'Light', icon: 'i-lucide-sun' },
  { value: 'dark', label: 'Dark', icon: 'i-lucide-moon' },
  { value: 'system', label: 'System', icon: 'i-lucide-monitor' },
]
const items = computed(() =>
  options.map((option) => ({
    label: option.label,
    icon: option.icon,
    type: 'checkbox' as const,
    checked: mode.preference === option.value,
    onSelect: () => choose(option.value),
  })),
)
</script>

<template>
  <ClientOnly>
    <UDropdownMenu :items="items" :content="{ align: 'end' }">
      <UButton
        :icon="mode.value === 'dark' ? 'i-lucide-moon' : 'i-lucide-sun'"
        color="neutral"
        variant="ghost"
        aria-label="Change theme"
      />
    </UDropdownMenu>
    <template #fallback><span class="block size-8" /></template>
  </ClientOnly>
</template>
