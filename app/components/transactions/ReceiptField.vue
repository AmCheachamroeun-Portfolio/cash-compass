<script setup lang="ts">
const { t } = useLanguage()
const path = defineModel<string | null>({ required: true })
const emit = defineEmits<{ uploaded: [path: string]; busy: [value: boolean] }>()
const input = useTemplateRef<HTMLInputElement>('input')
const { pending, run } = useAction()
watch(pending, (value) => emit('busy', value))

async function pick(event: Event) {
  const element = event.target as HTMLInputElement
  const file = element.files?.[0]
  element.value = ''
  if (!file) return
  await run(async () => {
    const stored = await useRepository().uploadReceipt(file)
    path.value = stored
    emit('uploaded', stored)
  })
}
</script>

<template>
  <div>
    <p class="mb-1.5 text-[13px] font-medium text-toned">{{ t('receipt.label') }}</p>
    <input
      ref="input"
      type="file"
      accept="image/jpeg,image/png,image/webp,application/pdf"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      @change="pick"
    />
    <div
      v-if="path"
      class="flex items-center gap-2 rounded-md border border-default px-3 py-2 text-sm"
    >
      <UIcon name="i-lucide-paperclip" class="size-4 text-muted" />
      <span class="flex-1">{{ t('receipt.attached') }}</span>
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :loading="pending"
        @click="input?.click()"
        >{{ t('receipt.replace') }}</UButton
      >
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        icon="i-lucide-x"
        :aria-label="t('receipt.remove')"
        @click="path = null"
      />
    </div>
    <UButton
      v-else
      color="neutral"
      variant="outline"
      icon="i-lucide-paperclip"
      :loading="pending"
      @click="input?.click()"
    >
      {{ t('receipt.attach') }}
    </UButton>
    <p class="mt-1.5 text-xs text-muted">{{ t('receipt.hint') }}</p>
  </div>
</template>
