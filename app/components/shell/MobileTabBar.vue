<script setup lang="ts">
const route = useRoute()
const { t } = useLanguage()
const editor = useTransactionEditor()
const store = useFinanceStore()
const more = ref(false)
const pick = (path: string) => NAVIGATION.find((item) => item.to === path)!
const left = [pick('/app'), pick('/app/transactions')]
const right = [pick('/app/budgets')]
const rest = NAVIGATION.filter((item) => ![...left, ...right].includes(item))
const moreActive = computed(() => rest.some((item) => isActivePath(route.path, item.to)))
watch(
  () => route.fullPath,
  () => (more.value = false),
)
const tab = 'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium'
</script>

<template>
  <nav
    :aria-label="t('nav.main')"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-default pb-[env(safe-area-inset-bottom)] lg:hidden"
  >
    <ul class="mx-auto grid max-w-lg grid-cols-5">
      <li v-for="item in left" :key="item.to">
        <NuxtLink
          :to="item.to"
          :class="[tab, isActivePath(route.path, item.to) ? 'text-primary' : 'text-muted']"
          :aria-current="isActivePath(route.path, item.to) ? 'page' : undefined"
        >
          <UIcon :name="item.icon" class="size-5" /><span class="max-w-full truncate px-px">{{
            t(item.label)
          }}</span>
        </NuxtLink>
      </li>
      <li class="grid place-items-center">
        <UButton
          icon="i-lucide-plus"
          size="xl"
          class="size-11 justify-center rounded-full"
          :aria-label="t('nav.addTransaction')"
          :disabled="store.status !== 'ready'"
          @click="editor.create()"
        />
      </li>
      <li v-for="item in right" :key="item.to">
        <NuxtLink
          :to="item.to"
          :class="[tab, isActivePath(route.path, item.to) ? 'text-primary' : 'text-muted']"
          :aria-current="isActivePath(route.path, item.to) ? 'page' : undefined"
        >
          <UIcon :name="item.icon" class="size-5" /><span class="max-w-full truncate px-px">{{
            t(item.label)
          }}</span>
        </NuxtLink>
      </li>
      <li>
        <button
          type="button"
          class="w-full cursor-pointer"
          :class="[tab, moreActive ? 'text-primary' : 'text-muted']"
          aria-haspopup="dialog"
          @click="more = true"
        >
          <UIcon name="i-lucide-menu" class="size-5" />{{ t('nav.more') }}
        </button>
      </li>
    </ul>
  </nav>

  <USlideover
    v-model:open="more"
    side="bottom"
    :title="t('nav.more')"
    :description="t('nav.moreDescription')"
  >
    <template #body>
      <ul class="grid grid-cols-2 gap-2">
        <li v-for="item in rest" :key="item.to">
          <NuxtLink
            :to="item.to"
            class="flex h-12 items-center gap-2.5 rounded-md border border-default px-3 text-sm"
            :class="
              isActivePath(route.path, item.to) ? 'bg-primary/10 text-primary' : 'text-default'
            "
          >
            <UIcon :name="item.icon" class="size-4.5 shrink-0" />
            <span class="truncate">{{ t(item.label) }}</span>
          </NuxtLink>
        </li>
      </ul>
      <DemoNotice class="mt-4" />
    </template>
  </USlideover>
</template>
