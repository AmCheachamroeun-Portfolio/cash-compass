import { randomUUID } from 'node:crypto'
import { MAX_RECEIPT_BYTES } from '#shared/finance/constants'
import { DomainError } from '#shared/finance/errors'
import type { ApiContext } from '../utils/api'
import { sniffFileType } from '../utils/files'

const BUCKET = 'receipts'

export function assertOwnReceipt({ userId }: ApiContext, path: string): void {
  const [folder, file, ...rest] = path.split('/')
  if (folder !== userId || !file || rest.length || !/^[\w-]+\.(jpg|png|webp|pdf)$/.test(file)) {
    throw new DomainError('That receipt is not available.', 404)
  }
}

export async function storeReceipt(context: ApiContext, data: Buffer): Promise<{ path: string }> {
  if (data.length > MAX_RECEIPT_BYTES) {
    throw new DomainError('Receipts must be 4 MB or smaller.', 413)
  }
  // The type is read from the file itself; names and headers can claim anything.
  const type = sniffFileType(data)
  if (!type) throw new DomainError('Upload a JPEG, PNG, WebP or PDF file.', 415)
  const path = `${context.userId}/${randomUUID()}.${type.extension}`
  const { error } = await context.db.storage
    .from(BUCKET)
    .upload(path, data, { contentType: type.mime, upsert: false })
  if (error) throw new DomainError('The receipt could not be uploaded.', 502)
  return { path }
}

export async function receiptUrl(context: ApiContext, path: string): Promise<{ url: string }> {
  assertOwnReceipt(context, path)
  const { data, error } = await context.db.storage.from(BUCKET).createSignedUrl(path, 60)
  if (error) throw new DomainError('That receipt is not available.', 404)
  return { url: data.signedUrl }
}

export async function removeUnusedReceipt(context: ApiContext, path: string): Promise<void> {
  assertOwnReceipt(context, path)
  const { count, error } = await context.db
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('receipt_path', path)
  if (!error && count === 0) await context.db.storage.from(BUCKET).remove([path])
}

export async function removeAllReceipts({ db, userId }: ApiContext): Promise<void> {
  for (;;) {
    const { data, error } = await db.storage.from(BUCKET).list(userId, { limit: 100 })
    if (error) throw new DomainError('Receipts could not be removed. Try again.', 502)
    if (!data.length) return
    const removed = await db.storage.from(BUCKET).remove(data.map((f) => `${userId}/${f.name}`))
    if (removed.error || !removed.data.length) {
      throw new DomainError('Receipts could not be removed. Try again.', 502)
    }
  }
}
