<script setup lang="ts">
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from '#shared/finance/constants'

const { t } = useLanguage()
const { store, data } = useWorkspace()
const { pending, run } = useAction()
const muted = computed(() => data.value.notifications.muted)

const toggle = (category: NotificationCategory, on: boolean) =>
  run(
    () =>
      store.setMutedNotifications(
        on ? muted.value.filter((c) => c !== category) : [...muted.value, category],
      ),
    t('notice.saved'),
  )
</script>

<template>
  <Panel :title="t('notice.title')" :description="t('notice.preferences')" flush>
    <ul class="divide-y divide-muted border-t border-muted">
      <li v-for="category in NOTIFICATION_CATEGORIES" :key="category" class="px-5 py-3.5">
        <USwitch
          :model-value="!muted.includes(category)"
          :label="t(`notice.${category}`)"
          :description="t(`notice.${category}Hint`)"
          :disabled="pending"
          :ui="{ root: 'flex-row-reverse justify-between gap-4', wrapper: 'ms-0' }"
          @update:model-value="toggle(category, $event)"
        />
      </li>
    </ul>
  </Panel>
</template>
