<script setup lang="ts">
import { categorySchema, type CategoryInput } from '#shared/schemas'
import type { Category, CategoryKind } from '#shared/types/domain'

const { t } = useLanguage()
const { store, data, categoryName } = useWorkspace()
const { pending, run } = useAction()
const confirm = useConfirm()

const kind = ref<CategoryKind>('expense')
const showArchived = ref(false)
const open = ref(false)
const editing = ref<Category | null>(null)
const form = reactive({ name: '', kind: 'expense' as CategoryKind, icon: 'shapes', color: 'stone' })

const items = computed(() =>
  data.value.categories.filter(
    (c) => c.kind === kind.value && (showArchived.value || !c.archivedAt),
  ),
)
const hasArchived = computed(() =>
  data.value.categories.some((c) => c.kind === kind.value && c.archivedAt),
)

function edit(category?: Category) {
  editing.value = category ?? null
  Object.assign(
    form,
    category
      ? { name: category.name, kind: category.kind, icon: category.icon, color: category.color }
      : { name: '', kind: kind.value, icon: 'shapes', color: 'stone' },
  )
  open.value = true
}

async function save(input: CategoryInput) {
  const done = await run(
    () => store.mutate((repo) => repo.saveCategory(input, editing.value?.id)),
    t(editing.value ? 'categoryAdmin.updated' : 'categoryAdmin.added'),
  )
  if (done) open.value = false
}

async function toggle(category: Category) {
  if (!category.archivedAt) {
    const yes = await confirm.ask({
      title: t('categoryAdmin.archiveTitle', { name: categoryName(category) }),
      description: t('categoryAdmin.archiveHint'),
      confirmLabel: t('categoryAdmin.archive'),
    })
    if (!yes) return
  }
  await run(
    () => store.mutate((repo) => repo.setCategoryArchived(category.id, !category.archivedAt)),
    t(category.archivedAt ? 'categoryAdmin.restored' : 'categoryAdmin.archived'),
  )
}
</script>

<template>
  <Panel :title="t('settings.categories')" :description="t('categoryAdmin.hint')" flush>
    <template #actions>
      <UButton size="sm" icon="i-lucide-plus" @click="edit()">{{ t('categoryAdmin.new') }}</UButton>
    </template>
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-default px-5 pb-3"
    >
      <UFieldGroup>
        <UButton
          v-for="option in ['expense', 'income'] as const"
          :key="option"
          size="sm"
          color="neutral"
          :variant="kind === option ? 'solid' : 'outline'"
          :aria-pressed="kind === option"
          @click="kind = option"
        >
          {{ t(option === 'expense' ? 'overview.expenses' : 'overview.income') }}
        </UButton>
      </UFieldGroup>
      <USwitch
        v-if="hasArchived"
        v-model="showArchived"
        :label="t('categoryAdmin.showArchived')"
        size="sm"
      />
    </div>
    <ul class="divide-y divide-muted">
      <li v-for="category in items" :key="category.id" class="flex items-center gap-3 px-5 py-2.5">
        <IconTile :icon="category.icon" :color="category.color" size="sm" />
        <span
          class="min-w-0 flex-1 truncate text-sm"
          :class="category.archivedAt ? 'text-muted' : 'text-highlighted'"
        >
          {{ categoryName(category)
          }}<span v-if="category.archivedAt" class="text-xs">{{
            t('categoryAdmin.archivedSuffix')
          }}</span>
        </span>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('categoryAdmin.editNamed', { name: categoryName(category) })"
          @click="edit(category)"
        />
        <UButton
          :icon="category.archivedAt ? 'i-lucide-archive-restore' : 'i-lucide-archive'"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="
            t(category.archivedAt ? 'categoryAdmin.restoreNamed' : 'categoryAdmin.archiveNamed', {
              name: categoryName(category),
            })
          "
          @click="toggle(category)"
        />
      </li>
    </ul>

    <FormDialog
      v-model:open="open"
      :title="
        t(
          editing
            ? 'categoryAdmin.edit'
            : form.kind === 'expense'
              ? 'categoryAdmin.newExpense'
              : 'categoryAdmin.newIncome',
        )
      "
      :schema="categorySchema"
      :state="form"
      :submit-label="t(editing ? 'ui.saveChanges' : 'categoryAdmin.add')"
      :pending="pending"
      @submit="save"
    >
      <UFormField :label="t('categoryAdmin.name')" name="name">
        <UInput v-model="form.name" :maxlength="40" autofocus />
      </UFormField>
      <AppearancePicker v-model:icon="form.icon as never" v-model:color="form.color as never" />
    </FormDialog>
  </Panel>
</template>
