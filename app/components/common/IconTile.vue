<script setup lang="ts">
import type { ColorKey } from '#shared/types/domain'

const props = withDefaults(
  defineProps<{ icon: string; color?: ColorKey | null; size?: 'sm' | 'md' | 'lg' }>(),
  { color: 'stone', size: 'md' },
)
const style = computed(() => {
  const [light, dark] = PALETTE[props.color ?? 'stone']
  return { '--tile': light, '--tile-dark': dark }
})
</script>

<template>
  <span
    :style="style"
    aria-hidden="true"
    class="grid shrink-0 place-items-center rounded-md bg-(--tile)/10 text-(--tile) dark:bg-(--tile-dark)/14 dark:text-(--tile-dark)"
    :class="{ 'size-7': size === 'sm', 'size-9': size === 'md', 'size-11': size === 'lg' }"
  >
    <UIcon :name="`i-lucide-${icon}`" :class="size === 'sm' ? 'size-3.5' : 'size-4.5'" />
  </span>
</template>
