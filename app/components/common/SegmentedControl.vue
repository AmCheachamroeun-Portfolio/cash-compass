<script setup lang="ts" generic="T extends string">
defineProps<{ options: { value: T; label: string }[]; label: string }>()
const model = defineModel<T>({ required: true })
const name = useId()
</script>

<template>
  <fieldset class="inline-flex rounded-md bg-elevated p-0.5">
    <legend class="sr-only">{{ label }}</legend>
    <label v-for="option in options" :key="option.value" class="flex-1 cursor-pointer">
      <input v-model="model" type="radio" :name="name" :value="option.value" class="peer sr-only" />
      <span
        class="block rounded px-3 py-1 text-center text-[13px] font-medium whitespace-nowrap text-muted transition-colors peer-checked:bg-default peer-checked:text-highlighted peer-checked:shadow-xs peer-focus-visible:ring-2 peer-focus-visible:ring-primary"
      >
        {{ option.label }}
      </span>
    </label>
  </fieldset>
</template>
