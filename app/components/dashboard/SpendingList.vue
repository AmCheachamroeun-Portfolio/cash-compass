<script setup lang="ts">
import { categoryLabel } from '#shared/finance/categories'
import type { CategoryTotal } from '#shared/finance/ledger'
import { formatMoney } from '#shared/finance/money'
import type { Category, CurrencyCode } from '#shared/types/domain'

const props = withDefaults(
  defineProps<{
    totals: CategoryTotal[]
    categories: Map<string, Category>
    currency: CurrencyCode
    limit?: number
  }>(),
  { limit: 6 },
)
const { t, locale } = useLanguage()
const rows = computed(() =>
  props.totals.slice(0, props.limit).map((item) => {
    const category = props.categories.get(item.categoryId ?? '')
    return {
      ...item,
      name: category ? categoryLabel(category, t) : t('term.uncategorised'),
      icon: category?.icon ?? 'shapes',
      color: category?.color ?? ('stone' as const),
    }
  }),
)
const hidden = computed(() => props.totals.length - rows.value.length)
</script>

<template>
  <EmptyState
    v-if="!rows.length"
    compact
    icon="i-lucide-chart-pie"
    :title="t('overview.noSpending')"
  />
  <ol v-else class="space-y-3.5">
    <li v-for="row in rows" :key="row.categoryId ?? 'none'" class="flex items-center gap-3">
      <IconTile :icon="row.icon" :color="row.color" size="sm" />
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline justify-between gap-3 text-[13px]">
          <span class="truncate text-highlighted">{{ row.name }}</span>
          <span class="figure shrink-0">
            <span class="font-medium text-highlighted">{{
              formatMoney(row.total, currency, { locale })
            }}</span>
            <span class="ms-2 inline-block w-9 text-right text-muted"
              >{{ Math.round(row.share * 100) }}%</span
            >
          </span>
        </div>
        <div class="mt-1.5 h-1 rounded-full bg-accented/50" aria-hidden="true">
          <div
            class="h-full rounded-full"
            :style="{
              width: `${row.share * 100}%`,
              background: PALETTE[row.color][$colorMode.value === 'dark' ? 1 : 0],
            }"
          />
        </div>
      </div>
    </li>
    <li v-if="hidden > 0" class="text-xs text-muted">
      {{ t('overview.smaller', { count: hidden }) }}
    </li>
  </ol>
</template>
