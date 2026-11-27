<script setup lang="ts">
import type { GoalProgress } from '#shared/finance/savings'

const props = defineProps<{ progress: GoalProgress }>()
const emit = defineEmits<{ close: [] }>()
const { store, data, date, money } = useWorkspace()
const { t } = useLanguage()
const { run } = useAction()
const confirm = useConfirm()
const open = computed({ get: () => true, set: () => emit('close') })
const entries = computed(() =>
  data.value.contributions
    .filter((c) => c.goalId === props.progress.goal.id)
    .sort((a, b) => b.date.localeCompare(a.date)),
)

async function remove(id: string) {
  const yes = await confirm.ask({
    title: t('goals.removeTitle'),
    description: t('goals.removeDescription'),
    confirmLabel: t('budget.remove'),
    destructive: true,
  })
  if (yes) {
    await run(() => store.mutate((repo) => repo.deleteContribution(id)), t('goals.removed'))
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="progress.goal.name"
    :description="t('goals.historyTitle')"
  >
    <template #body>
      <ul class="divide-y divide-muted">
        <li v-for="item in entries" :key="item.id" class="flex items-center gap-3 py-3">
          <IconTile
            :icon="item.kind === 'contribution' ? 'circle-plus' : 'wallet'"
            :color="item.kind === 'contribution' ? 'pine' : 'sand'"
            size="sm"
          />
          <div class="min-w-0 flex-1">
            <p class="text-sm text-highlighted">
              {{ t(`goals.${item.kind}`) }}
            </p>
            <p class="truncate text-xs text-muted">
              {{ date(item.date) }}<template v-if="item.note"> · {{ item.note }}</template>
            </p>
          </div>
          <p
            class="figure text-sm font-medium"
            :class="item.kind === 'contribution' ? 'text-positive' : 'text-highlighted'"
          >
            {{ item.kind === 'contribution' ? '+' : '−'
            }}{{ money(item.amount, progress.goal.currency) }}
          </p>
          <UButton
            icon="i-lucide-trash-2"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="t('goals.removeEntry')"
            @click="remove(item.id)"
          />
        </li>
        <li class="flex items-center justify-between py-3 text-sm text-muted">
          <span>{{ t('goals.before') }}</span>
          <span class="figure">{{
            money(progress.goal.initialAmount, progress.goal.currency)
          }}</span>
        </li>
      </ul>
    </template>
  </USlideover>
</template>
