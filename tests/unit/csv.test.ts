import { describe, expect, it } from 'vitest'
import { csvCell, exportTransactionsCsv, parseCsv, readImport } from '#shared/finance/csv'
import { account, category, id, transaction } from './fixtures'

const accounts = [account(1, { name: 'Bank' }), account(2, { name: 'Cash' })]
const categories = [
  category(10, { name: 'Other' }),
  category(11, { name: 'Salary', kind: 'income' }),
  category(12, { name: 'Other income', kind: 'income' }),
]
const options = {
  accounts,
  categories,
  defaultAccountId: id(1),
  dateOrder: 'iso' as const,
  existing: [],
}

describe('CSV', () => {
  it('reads quotes, line breaks and a byte order mark', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","line\n""two"""\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'line\n"two"'],
    ])
  })

  it('defuses spreadsheet formulas but keeps negative numbers', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)")
    expect(csvCell('@cmd')).toBe("'@cmd")
    expect(csvCell('-12.50')).toBe('-12.50')
  })

  it('imports signed amounts into the default account', () => {
    const rows = readImport(
      'date,description,amount\n2026-03-01,Coffee,-3.50\n2026-03-02,Pay,"1,000"\n',
      options,
    )
    expect(rows.map((r) => [r.input?.type, r.input?.amount, r.error])).toEqual([
      ['expense', '3.50', null],
      ['income', '1000', null],
    ])
  })

  it('reports bad rows by line instead of guessing', () => {
    const rows = readImport(
      'date,description,amount,account\n01/03/2026,A,5,\n2026-03-01,B,5,Nowhere\n',
      options,
    )
    expect(rows.map((r) => r.line)).toEqual([2, 3])
    expect(rows.every((r) => r.error && !r.input)).toBe(true)
  })

  it('flags rows already recorded, while allowing identical rows within a file', () => {
    const existing = [transaction({ amount: '5', date: '2026-03-01', description: 'Coffee' })]
    const csv =
      'date,description,amount\n2026-03-01,coffee,-5.00\n2026-03-02,Tea,-2\n2026-03-02,Tea,-2\n'
    expect(readImport(csv, { ...options, existing }).map((r) => r.duplicate)).toEqual([
      true,
      false,
      false,
    ])
  })

  it('can import its own export', () => {
    const original = [
      transaction({ amount: '5', description: '=odd, "name"', categoryId: id(10) }),
      transaction({
        type: 'transfer',
        categoryId: null,
        amount: '7',
        toAccountId: id(2),
        toAmount: '7',
      }),
    ]
    const rows = readImport(exportTransactionsCsv(original, accounts, categories), options)
    expect(rows.map((r) => r.error)).toEqual([null, null])
    expect(rows[0]!.input).toMatchObject({ description: '=odd, "name"', amount: '5' })
    expect(rows[1]!.input).toMatchObject({ type: 'transfer', toAccountId: id(2) })
  })

  it('needs the essential columns', () => {
    expect(() => readImport('date,amount\n2026-01-01,1\n', options)).toThrow(/description/)
  })
})
