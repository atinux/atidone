export function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const data = (error as { data?: { message?: string } }).data
    if (typeof data?.message === 'string' && data.message) return data.message
    if ('statusMessage' in error && typeof error.statusMessage === 'string' && error.statusMessage) return error.statusMessage
    if ('message' in error && typeof error.message === 'string' && error.message) return error.message
  }
  return 'Unexpected Error'
}
