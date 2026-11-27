<script setup lang="ts">
const props = withDefaults(
  defineProps<{ ratio: number; label: string; tone?: 'primary' | 'caution' | 'negative' }>(),
  { tone: 'primary' },
)
const percent = computed(() => Math.round(props.ratio * 100))
const width = computed(() => `${Math.min(100, Math.max(0, props.ratio * 100))}%`)
</script>

<template>
  <div
    role="progressbar"
    :aria-label="label"
    :aria-valuenow="Math.min(100, Math.max(0, percent))"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuetext="`${percent}%`"
    class="h-1.5 w-full overflow-hidden rounded-full bg-accented/70"
  >
    <div
      class="h-full rounded-full transition-[width] duration-500 ease-out"
      :class="{
        'bg-primary': tone === 'primary',
        'bg-amber-500': tone === 'caution',
        'bg-negative': tone === 'negative',
      }"
      :style="{ width }"
    />
  </div>
</template>
