<script setup lang="ts">
import type { Transaction, TransactionQuery } from '#shared/types/domain'

const props = defineProps<{
  items: Transaction[]
  perspective?: string
  sort: TransactionQuery['sort']
  direction: TransactionQuery['direction']
}>()
defineEmits<{ sort: [column: TransactionQuery['sort']] }>()

const { accountsById, categoriesById, date } = useWorkspace()
const { menu } = useTransactionActions()
const editor = useTransactionEditor()

const ariaSort = (column: string) =>
  props.sort === column ? (props.direction === 'asc' ? 'ascending' : 'descending') : 'none'
const sortIcon = (column: string) =>
  props.sort !== column
    ? 'i-lucide-chevrons-up-down'
    : props.direction === 'asc'
      ? 'i-lucide-arrow-up'
      : 'i-lucide-arrow-down'
const category = (t: Transaction) => categoriesById.value.get(t.categoryId ?? '')
const accountName = (id: string | null) => accountsById.value.get(id ?? '')?.name
</script>

<template>
  <!-- Phones and small tablets -->
  <ul class="divide-y divide-muted md:hidden">
    <li v-for="item in items" :key="item.id">
      <TransactionRow
        :transaction="item"
        :accounts="accountsById"
        :categories="categoriesById"
        :meta="date(item.date, 'short')"
        :perspective="perspective"
        class="py-3 ps-4 pe-2"
      >
        <UDropdownMenu :items="menu(item)" :content="{ align: 'end' }">
          <UButton
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            :aria-label="`Actions for ${item.description}`"
          />
        </UDropdownMenu>
      </TransactionRow>
    </li>
  </ul>

  <div class="overflow-x-auto max-md:hidden">
    <table class="w-full text-sm">
      <thead>
        <tr class="border-b border-default text-left text-xs text-muted">
          <th scope="col" class="w-32 py-2.5 ps-5 font-medium" :aria-sort="ariaSort('date')">
            <button
              type="button"
              class="flex cursor-pointer items-center gap-1 rounded hover:text-highlighted"
              @click="$emit('sort', 'date')"
            >
              Date <UIcon :name="sortIcon('date')" class="size-3.5" />
            </button>
          </th>
          <th scope="col" class="px-3 font-medium">Description</th>
          <th scope="col" class="px-3 font-medium max-lg:hidden">Category</th>
          <th scope="col" class="px-3 font-medium">Account</th>
          <th scope="col" class="px-3 text-right font-medium" :aria-sort="ariaSort('amount')">
            <button
              type="button"
              class="ml-auto flex cursor-pointer items-center gap-1 rounded hover:text-highlighted"
              @click="$emit('sort', 'amount')"
            >
              Amount <UIcon :name="sortIcon('amount')" class="size-3.5" />
            </button>
          </th>
          <th scope="col" class="w-14"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-muted">
        <tr v-for="item in items" :key="item.id" class="group transition-colors hover:bg-muted">
          <td class="figure py-3 ps-5 whitespace-nowrap text-muted">{{ date(item.date) }}</td>
          <td class="max-w-0 px-3">
            <div class="flex items-center gap-2.5">
              <IconTile
                :icon="category(item)?.icon ?? 'repeat'"
                :color="category(item)?.color ?? 'stone'"
                size="sm"
              />
              <div class="min-w-0">
                <button
                  type="button"
                  class="block max-w-full cursor-pointer truncate rounded text-left font-medium text-highlighted hover:underline"
                  @click="editor.edit(item)"
                >
                  {{ item.description }}
                </button>
                <p v-if="item.notes" class="truncate text-xs text-muted">{{ item.notes }}</p>
              </div>
              <UIcon
                v-if="item.receiptPath"
                name="i-lucide-paperclip"
                class="size-3.5 shrink-0 text-muted"
                aria-label="Has receipt"
              />
              <UIcon
                v-if="item.recurringId"
                name="i-lucide-repeat"
                class="size-3.5 shrink-0 text-muted"
                aria-label="Recurring"
              />
            </div>
          </td>
          <td class="px-3 whitespace-nowrap text-toned max-lg:hidden">
            {{ category(item)?.name ?? 'Transfer' }}
          </td>
          <td class="px-3 text-toned">
            {{ accountName(item.accountId) }}
            <template v-if="item.toAccountId"> → {{ accountName(item.toAccountId) }}</template>
          </td>
          <td class="px-3 text-right">
            <TransactionAmount
              :transaction="item"
              :currency="accountsById.get(item.accountId)!.currency"
              :to-currency="accountsById.get(item.toAccountId ?? '')?.currency"
              :perspective="perspective"
            />
          </td>
          <td class="pe-3 text-right">
            <UDropdownMenu :items="menu(item)" :content="{ align: 'end' }">
              <UButton
                icon="i-lucide-ellipsis"
                color="neutral"
                variant="ghost"
                :aria-label="`Actions for ${item.description}`"
              />
            </UDropdownMenu>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
