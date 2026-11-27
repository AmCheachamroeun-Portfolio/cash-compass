<script setup lang="ts">
definePageMeta({ layout: 'app', title: 'Settings' })
useHead({ title: 'Settings' })

const route = useRoute()
const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: 'i-lucide-user-round' },
  { id: 'preferences', label: 'Preferences', icon: 'i-lucide-sliders-horizontal' },
  { id: 'currencies', label: 'Currencies', icon: 'i-lucide-arrow-right-left' },
  { id: 'categories', label: 'Categories', icon: 'i-lucide-shapes' },
  { id: 'accounts', label: 'Accounts', icon: 'i-lucide-wallet' },
  { id: 'data', label: 'Data', icon: 'i-lucide-database' },
  { id: 'security', label: 'Security', icon: 'i-lucide-shield' },
] as const
const section = computed(() => SECTIONS.find((s) => s.id === route.query.tab)?.id ?? 'profile')
</script>

<template>
  <div class="grid items-start gap-4 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8">
    <nav
      aria-label="Settings sections"
      class="max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 lg:sticky lg:top-20"
    >
      <ul class="flex gap-1 lg:flex-col">
        <li v-for="item in SECTIONS" :key="item.id">
          <NuxtLink
            :to="{ query: { tab: item.id } }"
            replace
            :aria-current="section === item.id ? 'page' : undefined"
            class="flex h-9 items-center gap-2 rounded-md px-3 text-sm whitespace-nowrap"
            :class="
              section === item.id
                ? 'bg-accented font-medium text-highlighted'
                : 'text-toned hover:bg-elevated'
            "
          >
            <UIcon :name="item.icon" class="size-4" />
            {{ item.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>
    <div class="min-w-0 max-w-3xl">
      <ProfileSettings v-if="section === 'profile'" />
      <PreferenceSettings v-else-if="section === 'preferences'" />
      <CurrencySettings v-else-if="section === 'currencies'" />
      <CategoryManager v-else-if="section === 'categories'" />
      <AccountSettings v-else-if="section === 'accounts'" />
      <DataSettings v-else-if="section === 'data'" />
      <SecuritySettings v-else />
    </div>
  </div>
</template>
