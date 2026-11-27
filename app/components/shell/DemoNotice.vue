<script setup lang="ts">
const { t } = useLanguage()
const { isDemo } = useAppMode()
const demo = useDemoControls()
</script>

<template>
  <div v-if="isDemo" class="rounded-md border border-dashed border-accented p-3">
    <p class="flex items-center gap-1.5 text-[13px] font-medium text-highlighted">
      <UIcon name="i-lucide-flask-conical" class="size-3.5 text-brass-500" />
      {{ t('demo.title') }}
    </p>
    <p class="mt-1 text-xs leading-relaxed text-muted">
      {{ t('demo.note') }}
    </p>
    <div class="mt-2 flex gap-3 text-xs font-medium">
      <button
        type="button"
        class="cursor-pointer rounded text-primary hover:underline"
        @click="demo.reset"
      >
        {{ t('demo.reset') }}
      </button>
      <button
        type="button"
        class="cursor-pointer rounded text-muted hover:underline"
        @click="demo.exit"
      >
        {{ t('demo.exit') }}
      </button>
    </div>
  </div>
</template>
