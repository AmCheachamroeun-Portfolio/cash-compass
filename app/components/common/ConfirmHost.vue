<script setup lang="ts">
const { t } = useLanguage()
const { request, answer } = useConfirm()
const open = computed({
  get: () => request.value !== null,
  set: (value) => {
    if (!value) answer(false)
  },
})
</script>

<template>
  <!-- Raised so it sits above any panel or drawer that asked for it. -->
  <UModal
    v-model:open="open"
    :title="request?.title"
    :description="request?.description"
    :ui="{ overlay: 'z-50', content: 'z-50' }"
  >
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" @click="answer(false)">{{
          t('ui.cancel')
        }}</UButton>
        <UButton :color="request?.destructive ? 'error' : 'primary'" @click="answer(true)">
          {{ request?.confirmLabel }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
