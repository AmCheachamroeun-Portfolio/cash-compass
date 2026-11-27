export interface ConfirmRequest {
  title: string
  description: string
  confirmLabel: string
  destructive?: boolean
}

let resolver: ((answer: boolean) => void) | undefined

/** Promise-based confirmation, rendered once by ConfirmHost. */
export function useConfirm() {
  const request = useState<ConfirmRequest | null>('confirm', () => null)

  return {
    request,
    ask(next: ConfirmRequest): Promise<boolean> {
      resolver?.(false)
      request.value = next
      return new Promise((resolve) => (resolver = resolve))
    },
    answer(value: boolean) {
      request.value = null
      resolver?.(value)
      resolver = undefined
    },
  }
}
