/** True only when real-looking project values have been supplied (not the placeholders). */
export function isSupabaseConfigured(url?: string, key?: string): boolean {
  if (!url || !key) return false
  if (url.includes('your-project-id') || url.includes('unconfigured.invalid')) return false
  if (key.startsWith('your-') || key === 'unconfigured') return false
  return /^https?:\/\//.test(url)
}
