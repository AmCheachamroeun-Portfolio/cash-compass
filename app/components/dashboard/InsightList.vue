<script setup lang="ts">
import type { Insight } from '#shared/finance/insights'

const { t } = useLanguage()
defineProps<{ insights: Insight[] }>()
</script>

<template>
  <section
    v-if="insights.length"
    :aria-label="t('overview.insights')"
    class="panel overflow-hidden"
  >
    <ul
      class="grid gap-px bg-(--ui-border) sm:grid-cols-2"
      :class="
        insights.length > 2 ? (insights.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4') : ''
      "
    >
      <li
        v-for="insight in insights"
        :key="insight.id"
        class="flex gap-3 bg-default px-4 py-3.5"
        :class="{ 'sm:last:odd:col-span-2 xl:last:odd:col-span-1': true }"
      >
        <UIcon
          :name="insight.icon"
          class="mt-0.5 size-4 shrink-0"
          :class="{
            'text-positive': insight.tone === 'positive',
            'text-caution': insight.tone === 'caution',
            'text-muted': insight.tone === 'neutral',
          }"
        />
        <div>
          <h2 class="text-sm font-medium text-highlighted">{{ insight.title }}</h2>
          <p class="mt-0.5 text-[13px] leading-snug text-muted">{{ insight.detail }}</p>
        </div>
      </li>
    </ul>
  </section>
</template>
