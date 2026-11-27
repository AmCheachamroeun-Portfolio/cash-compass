<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'

const { t } = useLanguage()
defineProps<{
  title: string
  description?: string
  schema: z.ZodType
  state: object
  submitLabel: string
  pending?: boolean
  destructive?: boolean
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ submit: [data: never] }>()
const id = useId()
const { localized } = useErrorText()
const submit = (event: FormSubmitEvent<unknown>) => emit('submit', event.data as never)
</script>

<template>
  <UModal v-model:open="open" :title="title" :description="description">
    <template #body>
      <UForm :id="id" :schema="localized(schema)" :state="state" class="space-y-4" @submit="submit">
        <slot />
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full items-center gap-2">
        <slot name="extra" />
        <UButton class="ml-auto" color="neutral" variant="ghost" @click="open = false">
          {{ t('ui.cancel') }}
        </UButton>
        <UButton
          type="submit"
          :form="id"
          :color="destructive ? 'error' : 'primary'"
          :loading="pending"
          >{{ submitLabel }}</UButton
        >
      </div>
    </template>
  </UModal>
</template>
