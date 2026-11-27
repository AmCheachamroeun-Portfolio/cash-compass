/** A broken business rule. The message is safe to show to the person using the app. */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly statusCode: number = 422,
  ) {
    super(message)
    this.name = 'DomainError'
  }
}
