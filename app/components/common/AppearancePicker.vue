<script setup lang="ts">
import { COLOR_KEYS, ICON_KEYS } from '#shared/finance/constants'
import type { ColorKey } from '#shared/types/domain'

const { t } = useLanguage()
const icon = defineModel<(typeof ICON_KEYS)[number]>('icon', { required: true })
const color = defineModel<ColorKey>('color', { required: true })
const name = useId()
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-[13px] font-medium text-toned">{{ t('ui.colour') }}</legend>
    <div class="flex flex-wrap gap-2">
      <label v-for="key in COLOR_KEYS" :key="key" class="cursor-pointer">
        <input
          v-model="color"
          type="radio"
          :name="`${name}-color`"
          :value="key"
          class="peer sr-only"
        />
        <span class="sr-only">{{ t(`color.${key}`) }}</span>
        <span
          class="block size-6 rounded-full ring-offset-2 ring-offset-(--ui-bg) peer-checked:ring-2 peer-checked:ring-(--ui-text-highlighted) peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
          :style="{ background: PALETTE[key][0] }"
        />
      </label>
    </div>
  </fieldset>
  <fieldset>
    <legend class="mb-1.5 text-[13px] font-medium text-toned">{{ t('ui.icon') }}</legend>
    <div
      class="grid max-h-32 grid-cols-8 gap-1 overflow-y-auto rounded-md border border-default p-1.5 sm:grid-cols-10"
    >
      <label v-for="key in ICON_KEYS" :key="key" class="cursor-pointer" :title="t(`icon.${key}`)">
        <input
          v-model="icon"
          type="radio"
          :name="`${name}-icon`"
          :value="key"
          class="peer sr-only"
        />
        <span class="sr-only">{{ t(`icon.${key}`) }}</span>
        <span
          class="grid aspect-square place-items-center rounded text-muted hover:bg-elevated peer-checked:bg-primary/12 peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
        >
          <UIcon :name="`i-lucide-${key}`" class="size-4" />
        </span>
      </label>
    </div>
  </fieldset>
</template>
