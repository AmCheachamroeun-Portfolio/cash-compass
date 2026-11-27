<script setup lang="ts">
import { BarChart, LineChart } from 'echarts/charts'
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { use, type ComposeOption } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import type { BarSeriesOption, LineSeriesOption } from 'echarts/charts'
import VChart from 'vue-echarts'

use([
  BarChart,
  LineChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  AriaComponent,
  CanvasRenderer,
])

defineProps<{
  option: ComposeOption<BarSeriesOption | LineSeriesOption> | Record<string, unknown>
}>()
</script>

<template>
  <VChart :option="option" :update-options="{ notMerge: true }" autoresize class="size-full" />
</template>
