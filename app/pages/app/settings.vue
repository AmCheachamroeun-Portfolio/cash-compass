<script setup lang="ts">
definePageMeta({ layout: 'app', title: 'nav.settings' })
const { t } = useLanguage()
useHead({ title: () => t('nav.settings') })

const route = useRoute()
const SECTIONS = [
  { id: 'profile', icon: 'i-lucide-user-round' },
  { id: 'preferences', icon: 'i-lucide-sliders-horizontal' },
  { id: 'currencies', icon: 'i-lucide-arrow-right-left' },
  { id: 'notifications', icon: 'i-lucide-bell' },
  { id: 'categories', icon: 'i-lucide-shapes' },
  { id: 'accounts', icon: 'i-lucide-wallet' },
  { id: 'data', icon: 'i-lucide-database' },
  { id: 'security', icon: 'i-lucide-shield' },
] as const
const section = computed(() => SECTIONS.find((s) => s.id === route.query.tab)?.id ?? 'profile')

// On phones the sections scroll sideways; keep the open one in view.
const nav = useTemplateRef<HTMLElement>('nav')
const reveal = () =>
  nav.value
    ?.querySelector('[aria-current="page"]')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
onMounted(reveal)
watch(section, reveal, { flush: 'post' })
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8">
    <nav
      ref="nav"
      :aria-label="t('settings.sections')"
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
            {{ t(`settings.${item.id}`) }}
          </NuxtLink>
        </li>
      </ul>
    </nav>
    <div class="min-w-0 max-w-3xl">
      <ProfileSettings v-if="section === 'profile'" />
      <PreferenceSettings v-else-if="section === 'preferences'" />
      <CurrencySettings v-else-if="section === 'currencies'" />
      <NotificationSettings v-else-if="section === 'notifications'" />
      <CategoryManager v-else-if="section === 'categories'" />
      <AccountSettings v-else-if="section === 'accounts'" />
      <DataSettings v-else-if="section === 'data'" />
      <SecuritySettings v-else />
    </div>
  </div>
</template>
