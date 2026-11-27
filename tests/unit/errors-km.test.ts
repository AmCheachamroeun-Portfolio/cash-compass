import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { KHMER_MESSAGES, localizeMessage } from '#shared/errors-km'
import { transactionSchema } from '#shared/schemas'

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    return entry.isDirectory() ? files(path) : /\.(ts|vue|sql)$/.test(entry.name) ? [path] : []
  })

const read = (path: string) => readFileSync(path, 'utf8')
const matches = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]!)

/** Every fixed message the application can raise, gathered from the source itself. */
function raisedMessages(): string[] {
  const code = ['app', 'server', 'shared']
    .flatMap(files)
    .filter((path) => !path.endsWith('errors-km.ts'))
    .map(read)
    .join('\n')
  const schemas = read('shared/schemas/index.ts')
  const signIn = read('app/utils/errors.ts')
  const sql = files('supabase/migrations').map(read).join('\n')

  return [
    ...matches(code, /DomainError\(\s*'((?:[^'\\]|\\.)+)'/g),
    ...matches(code, /(?:duplicate|reference|message):\s*'([A-Z][^']+)'/g),
    ...matches(code, /(?:duplicate|reference) \?\? '([^']+)'/g),
    ...matches(code, /generic \? '([^']+)'/g),
    ...matches(schemas, /'([A-Z][a-z]+ [^']*)'/g),
    ...matches(schemas, /name\('([^']+)'/g).map((label) => `Enter ${label}`),
    ...matches(signIn, /(?:_\w+|FALLBACK =):?\s*'([A-Z][^']+)'/g),
    ...matches(signIn, /return '([A-Z][^']+)'/g),
    // Messages raised by database triggers reach people with a full stop added.
    ...matches(sql, /raise exception '([^'%]+)' using errcode = '23514'/g).map((m) => `${m}.`),
    ...matches(sql, /raise exception '([^'%]+)'\s+using errcode = '23514'/g).map((m) => `${m}.`),
    ...matches(read('shared/demo/engine.ts'), /find\(state\.\w+, [^,]+, '(\w+)'\)/g).map(
      (label) => `That ${label} could not be found.`,
    ),
  ]
}

describe('Khmer error messages', () => {
  it('covers every message the application raises', () => {
    const messages = [...new Set(raisedMessages())]
    expect(messages.length).toBeGreaterThan(90)
    expect(messages.filter((m) => localizeMessage(m, 'km') === m)).toEqual([])
  })

  it('fills in names and numbers, including inside an import row', () => {
    expect(localizeMessage('Row 3: Choose an expense category for this expense.', 'km')).toBe(
      'ជួរទី 3៖ សូមជ្រើសរើសប្រភេទចំណាយសម្រាប់ចំណាយនេះ។',
    )
    expect(
      localizeMessage('Savings is archived. Restore it to record new activity.', 'km'),
    ).toContain('Savings')
  })

  it('leaves English alone and keeps anything it does not know', () => {
    expect(localizeMessage('Choose a month', 'en')).toBe('Choose a month')
    expect(localizeMessage('An unexpected sentence', 'km')).toBe('An unexpected sentence')
  })

  it('writes every entry in Khmer', () => {
    for (const [english, khmer] of Object.entries(KHMER_MESSAGES)) {
      expect(khmer, english).toMatch(/[ក-៿]/)
    }
  })

  it('translates what a form check reports', () => {
    const result = transactionSchema.safeParse({ type: 'expense', amount: '', date: '' })
    for (const issue of result.error!.issues) {
      expect(localizeMessage(issue.message, 'km'), issue.message).toMatch(/[ក-៿]/)
    }
  })
})
