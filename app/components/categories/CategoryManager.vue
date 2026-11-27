<script setup lang="ts">
import { categorySchema, type CategoryInput } from '#shared/schemas'
import type { Category, CategoryKind } from '#shared/types/domain'

const { store, data } = useWorkspace()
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
    editing.value ? 'Category updated' : 'Category added',
  )
  if (done) open.value = false
}

async function toggle(category: Category) {
  if (!category.archivedAt) {
    const yes = await confirm.ask({
      title: `Archive “${category.name}”?`,
      description: 'It stays on past transactions but can no longer be chosen for new ones.',
      confirmLabel: 'Archive',
    })
    if (!yes) return
  }
  await run(
    () => store.mutate((repo) => repo.setCategoryArchived(category.id, !category.archivedAt)),
    category.archivedAt ? 'Category restored' : 'Category archived',
  )
}
</script>

<template>
  <Panel title="Categories" description="Organise income and spending." flush>
    <template #actions>
      <UButton size="sm" icon="i-lucide-plus" @click="edit()">New category</UButton>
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
          {{ option === 'expense' ? 'Expenses' : 'Income' }}
        </UButton>
      </UFieldGroup>
      <USwitch v-if="hasArchived" v-model="showArchived" label="Show archived" size="sm" />
    </div>
    <ul class="divide-y divide-muted">
      <li v-for="category in items" :key="category.id" class="flex items-center gap-3 px-5 py-2.5">
        <IconTile :icon="category.icon" :color="category.color" size="sm" />
        <span
          class="min-w-0 flex-1 truncate text-sm"
          :class="category.archivedAt ? 'text-muted' : 'text-highlighted'"
        >
          {{ category.name }}<span v-if="category.archivedAt" class="text-xs"> · Archived</span>
        </span>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="`Edit ${category.name}`"
          @click="edit(category)"
        />
        <UButton
          :icon="category.archivedAt ? 'i-lucide-archive-restore' : 'i-lucide-archive'"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="`${category.archivedAt ? 'Restore' : 'Archive'} ${category.name}`"
          @click="toggle(category)"
        />
      </li>
    </ul>

    <FormDialog
      v-model:open="open"
      :title="editing ? 'Edit category' : `New ${form.kind} category`"
      :schema="categorySchema"
      :state="form"
      :submit-label="editing ? 'Save changes' : 'Add category'"
      :pending="pending"
      @submit="save"
    >
      <UFormField label="Name" name="name">
        <UInput v-model="form.name" :maxlength="40" autofocus />
      </UFormField>
      <AppearancePicker v-model:icon="form.icon as never" v-model:color="form.color as never" />
    </FormDialog>
  </Panel>
</template>
