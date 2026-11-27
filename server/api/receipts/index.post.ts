import { MAX_RECEIPT_BYTES } from '#shared/finance/constants'
import { DomainError } from '#shared/finance/errors'
import { storeReceipt } from '../../services/receipts'

export default defineApiHandler(async (context) => {
  // Refuse oversized bodies before buffering them.
  const length = Number(getRequestHeader(context.event, 'content-length') ?? 0)
  if (!length || length > MAX_RECEIPT_BYTES + 10_000) {
    throw new DomainError('Receipts must be 4 MB or smaller.', 413)
  }
  const parts = await readMultipartFormData(context.event)
  const file = parts?.find((part) => part.name === 'file')
  if (!file?.data.length) throw new DomainError('Choose a file to upload.')
  return storeReceipt(context, file.data)
})
