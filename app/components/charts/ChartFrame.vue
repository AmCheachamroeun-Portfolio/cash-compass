<script setup lang="ts">
/** Reserves space, defers the chart library and offers the same data as a table. */
withDefaults(
  defineProps<{
    option: Record<string, unknown>
    label: string
    head: string[]
    rows: string[][]
    height?: number
    empty?: boolean
  }>(),
  { height: 260 },
)
</script>

<template>
  <figure class="min-w-0" :style="{ height: `${height}px` }">
    <EmptyState
      v-if="empty"
      compact
      icon="i-lucide-chart-column"
      title="Nothing to chart yet"
      description="Data appears here once there is activity in this period."
      class="h-full justify-center"
    />
    <template v-else>
      <div role="img" :aria-label="label" class="size-full">
        <ClientOnly>
          <LazyBaseChart :option="option" />
          <template #fallback><USkeleton class="size-full" /></template>
        </ClientOnly>
      </div>
      <div class="sr-only">
        <table>
          <caption>
            {{
              label
            }}
          </caption>
          <thead>
            <tr>
              <th v-for="cell in head" :key="cell" scope="col">{{ cell }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in rows" :key="i">
              <td v-for="(cell, j) in row" :key="j">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </figure>
</template>
