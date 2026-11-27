import { formatMoney } from '#shared/finance/money'
import type { CurrencyCode } from '#shared/types/domain'
import type { ChartTheme } from '~/composables/useChartTheme'

export interface Series {
  name: string
  color: string
  /** Decimal strings; converted to numbers only to position marks. */
  data: string[]
  type?: 'bar' | 'line'
  stack?: string
  area?: boolean
  dashed?: boolean
}

export function chartOption(
  theme: ChartTheme,
  currency: CurrencyCode,
  labels: string[],
  series: Series[],
  { zeroBased = true, locale = 'en-US' }: { zeroBased?: boolean; locale?: string } = {},
) {
  const reduced =
    import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // A gap in a series arrives as NaN.
  const money = (value: unknown) =>
    Number.isFinite(Number(value ?? 0))
      ? formatMoney(String(value ?? 0), currency, { locale })
      : '—'
  const legend = series.length > 1

  return {
    animation: !reduced,
    animationDuration: 350,
    textStyle: { fontFamily: "'Geist Variable', 'Noto Sans Khmer Variable', sans-serif" },
    grid: { left: 0, right: 6, top: legend ? 36 : 12, bottom: 0, containLabel: true },
    legend: legend
      ? {
          top: 0,
          left: 0,
          type: 'scroll',
          icon: 'roundRect',
          itemWidth: 9,
          itemHeight: 9,
          itemGap: 16,
          textStyle: { color: theme.muted, fontSize: 12 },
          pageTextStyle: { color: theme.muted },
        }
      : undefined,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: theme.text, fontSize: 12 },
      extraCssText: 'box-shadow:0 6px 20px rgb(0 0 0 / .12);border-radius:8px',
      axisPointer: {
        type: series.some((s) => s.type === 'line') ? 'line' : 'shadow',
        lineStyle: { color: theme.border },
        shadowStyle: { color: theme.dark ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.035)' },
      },
      valueFormatter: money,
    },
    xAxis: {
      type: 'category',
      data: labels,
      boundaryGap: !series.every((s) => s.type === 'line'),
      axisLine: { lineStyle: { color: theme.border } },
      axisTick: { show: false },
      axisLabel: { color: theme.muted, fontSize: 11, hideOverlap: true, margin: 10 },
    },
    yAxis: {
      type: 'value',
      scale: !zeroBased,
      splitNumber: 4,
      splitLine: { lineStyle: { color: theme.grid } },
      axisLabel: {
        color: theme.muted,
        fontSize: 11,
        formatter: (value: number) =>
          formatMoney(String(value), currency, { compact: true, locale }),
      },
    },
    series: series.map((item) => {
      const type = item.type ?? 'bar'
      return {
        name: item.name,
        type,
        stack: item.stack,
        data: item.data.map(Number),
        color: item.color,
        ...(type === 'bar'
          ? { barMaxWidth: 22, itemStyle: { borderRadius: item.stack ? 0 : [3, 3, 0, 0] } }
          : {
              showSymbol: false,
              symbolSize: 7,
              lineStyle: { width: 2, type: item.dashed ? 'dashed' : 'solid' },
              areaStyle: item.area ? { opacity: theme.dark ? 0.14 : 0.08 } : undefined,
            }),
      }
    }),
  }
}
