export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadFile(name: string, contents: string, type: string): void {
  downloadBlob(name, new Blob([contents], { type: `${type};charset=utf-8` }))
}
