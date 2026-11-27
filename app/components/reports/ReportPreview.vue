<script setup lang="ts">
import type { ReportDocument, ReportSection } from '#shared/report/document'

/** The report on screen, built from the same model the PDF is drawn from. */
const props = withDefaults(defineProps<{ report: ReportDocument; rowLimit?: number }>(), {
  rowLimit: 50,
})
const { t } = useLanguage()

const rows = (section: ReportSection) =>
  section.id === 'transactions' ? section.rows.slice(0, props.rowLimit) : section.rows
/** Dates stay on one line when a narrow screen scrolls the table. */
const isDateCell = (section: ReportSection, position: number) =>
  position === 0 && (section.id === 'transactions' || section.id === 'largest')
</script>

<template>
  <article
    class="panel mx-auto w-full max-w-4xl px-4 py-6 sm:px-10 sm:py-9"
    :aria-label="t('reportPage.preview')"
  >
    <header class="border-b border-inverted pb-5">
      <div class="flex items-center justify-between gap-3">
        <AppLogo class="h-6" />
        <p v-if="report.notice" class="text-xs text-muted">{{ report.notice }}</p>
      </div>
      <h2 class="mt-6 text-2xl font-semibold tracking-tight text-highlighted">
        {{ report.title }}
      </h2>
      <p class="mt-1 text-[15px] text-default">{{ report.period }}</p>
      <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
        <li v-for="line in report.meta" :key="line">{{ line }}</li>
      </ul>
    </header>

    <section class="mt-5" :aria-label="report.summaryTitle">
      <h3 class="sr-only">{{ report.summaryTitle }}</h3>
      <dl class="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
        <div
          v-for="figure in report.figures"
          :key="figure.label"
          class="min-w-0 border-b border-muted py-3"
        >
          <dt class="text-xs text-muted">{{ figure.label }}</dt>
          <dd
            class="figure mt-0.5 text-lg font-semibold break-words text-highlighted sm:text-xl"
            :class="{
              'text-positive!': figure.tone === 'positive',
              'text-negative!': figure.tone === 'negative',
            }"
          >
            {{ figure.value }}
          </dd>
          <dd v-if="figure.note" class="mt-0.5 text-[11px] text-muted">{{ figure.note }}</dd>
        </div>
      </dl>
    </section>

    <section v-for="section in report.sections" :key="section.id" class="mt-8">
      <h3 :id="`report-${section.id}`" class="text-sm font-semibold text-highlighted">
        {{ section.title }}
      </h3>
      <p v-if="section.note" class="mt-0.5 text-xs text-muted">{{ section.note }}</p>
      <p v-if="!section.rows.length" class="mt-2 text-[13px] text-muted">{{ section.empty }}</p>
      <div
        v-else
        class="mt-2 overflow-x-auto"
        role="region"
        tabindex="0"
        :aria-labelledby="`report-${section.id}`"
      >
        <table class="w-full text-[13px]" :class="section.columns.length > 3 && 'min-w-136'">
          <thead class="text-[11px] text-muted">
            <tr class="border-b border-accented">
              <th
                v-for="column in section.columns"
                :key="column.label"
                scope="col"
                class="px-2 py-1.5 align-bottom font-medium first:ps-0 last:pe-0"
                :class="column.align === 'end' ? 'text-end' : 'text-start'"
              >
                {{ column.label }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-muted">
            <tr
              v-for="(row, index) in rows(section)"
              :key="index"
              :class="row.strong && 'font-semibold text-highlighted'"
            >
              <td
                v-for="(cell, position) in row.cells"
                :key="position"
                class="px-2 py-2 align-top first:ps-0 last:pe-0"
                :class="[
                  section.columns[position]!.align === 'end'
                    ? 'figure text-end whitespace-nowrap'
                    : 'text-start',
                  isDateCell(section, position) && 'whitespace-nowrap',
                ]"
              >
                {{ cell }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="rows(section).length < section.rows.length" class="mt-2 text-xs text-muted">
        {{ t('reportPage.shortened', { shown: rowLimit, total: section.rows.length }) }}
      </p>
    </section>

    <footer class="mt-8 space-y-1.5 border-t border-default pt-3 text-[11px] text-muted">
      <p v-for="note in report.footnotes" :key="note">{{ note }}</p>
    </footer>
  </article>
</template>
