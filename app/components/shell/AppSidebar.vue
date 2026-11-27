<script setup lang="ts">
const collapsed = useCookie<boolean>('cc-sidebar-collapsed', { default: () => false })
const route = useRoute()
const { t } = useLanguage()
</script>

<template>
  <aside
    class="sticky top-0 hidden h-dvh shrink-0 flex-col border-e border-default bg-default transition-[width] duration-200 ease-out lg:flex"
    :class="collapsed ? 'w-17' : 'w-60'"
  >
    <div class="flex h-15 items-center px-4.5">
      <NuxtLink to="/app" class="rounded" :aria-label="t('nav.home')">
        <AppLogo :compact="collapsed" class="h-7" />
      </NuxtLink>
    </div>

    <nav :aria-label="t('nav.main')" class="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
      <UTooltip
        v-for="item in NAVIGATION"
        :key="item.to"
        :text="t(item.label)"
        :disabled="!collapsed"
        :content="{ side: 'right' }"
      >
        <NuxtLink
          :to="item.to"
          :aria-current="isActivePath(route.path, item.to) ? 'page' : undefined"
          :aria-label="t(item.label)"
          class="flex h-9 items-center gap-2.5 rounded-md px-3 text-sm transition-colors"
          :class="
            isActivePath(route.path, item.to)
              ? 'bg-primary/10 font-medium text-primary'
              : 'text-toned hover:bg-elevated hover:text-highlighted'
          "
        >
          <UIcon :name="item.icon" class="size-4.5 shrink-0" />
          <span v-if="!collapsed" class="truncate">{{ t(item.label) }}</span>
        </NuxtLink>
      </UTooltip>
    </nav>

    <div class="space-y-2 border-t border-default p-3">
      <DemoNotice v-if="!collapsed" />
      <UButton
        :icon="collapsed ? 'i-lucide-panel-left-open' : 'i-lucide-panel-left-close'"
        color="neutral"
        variant="ghost"
        class="w-full px-3"
        :aria-label="t(collapsed ? 'nav.expandSidebar' : 'nav.collapseSidebar')"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        <span v-if="!collapsed">{{ t('nav.collapse') }}</span>
      </UButton>
    </div>
  </aside>
</template>
