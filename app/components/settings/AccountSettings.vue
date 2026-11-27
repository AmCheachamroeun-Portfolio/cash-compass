<script setup lang="ts">
import type { Account } from '#shared/types/domain'

const { store, data } = useWorkspace()
const { run } = useAction()
const confirm = useConfirm()
const open = ref(false)
const editing = ref<Account | null>(null)

function edit(account: Account | null) {
  editing.value = account
  open.value = true
}

async function toggle(account: Account) {
  if (!account.archivedAt) {
    const yes = await confirm.ask({
      title: `Archive “${account.name}”?`,
      description:
        'Its balance will no longer count toward totals, and its recurring payments will be paused. History is kept.',
      confirmLabel: 'Archive',
    })
    if (!yes) return
  }
  await run(
    () => store.mutate((repo) => repo.setAccountArchived(account.id, !account.archivedAt)),
    account.archivedAt ? 'Account restored' : 'Account archived',
  )
}
</script>

<template>
  <Panel title="Accounts" description="Edit, archive or restore accounts." flush>
    <template #actions>
      <UButton size="sm" icon="i-lucide-plus" @click="edit(null)">New account</UButton>
    </template>
    <ul class="divide-y divide-muted border-t border-muted">
      <li
        v-for="account in data.accounts"
        :key="account.id"
        class="flex items-center gap-3 px-5 py-2.5"
      >
        <IconTile :icon="account.icon" :color="account.color" size="sm" />
        <NuxtLink
          :to="`/app/accounts/${account.id}`"
          class="min-w-0 flex-1 truncate rounded text-sm hover:underline"
          :class="account.archivedAt ? 'text-muted' : 'text-highlighted'"
        >
          {{ account.name }}<span v-if="account.archivedAt" class="text-xs"> · Archived</span>
        </NuxtLink>
        <span class="text-xs text-muted">{{ account.currency }}</span>
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="`Edit ${account.name}`"
          @click="edit(account)"
        />
        <UButton
          :icon="account.archivedAt ? 'i-lucide-archive-restore' : 'i-lucide-archive'"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="`${account.archivedAt ? 'Restore' : 'Archive'} ${account.name}`"
          @click="toggle(account)"
        />
      </li>
    </ul>
    <EmptyState
      v-if="!data.accounts.length"
      compact
      icon="i-lucide-wallet"
      title="No accounts yet"
    />
    <LazyAccountForm v-if="open" v-model:open="open" :account="editing" />
  </Panel>
</template>
