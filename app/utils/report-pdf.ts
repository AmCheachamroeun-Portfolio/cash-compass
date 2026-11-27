import latinBold from '@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf?url'
import latinRegular from '@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf?url'
import khmerBold from '@expo-google-fonts/noto-sans-khmer/600SemiBold/NotoSansKhmer_600SemiBold.ttf?url'
import khmerRegular from '@expo-google-fonts/noto-sans-khmer/400Regular/NotoSansKhmer_400Regular.ttf?url'
import type { ReportDocument } from '#shared/report/document'

async function loadFont(url: string): Promise<Uint8Array> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Font request failed with ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

/**
 * Builds the PDF in the browser, so the figures never leave the device. The renderer,
 * its shaping engine and the fonts are fetched only when someone asks for a file.
 */
export async function downloadReportPdf(report: ReportDocument): Promise<void> {
  const [{ renderReportPdf }, ...fonts] = await Promise.all([
    import('#shared/pdf/report'),
    ...[latinRegular, latinBold, khmerRegular, khmerBold].map(loadFont),
  ])
  const bytes = await renderReportPdf(report, {
    latinRegular: fonts[0]!,
    latinBold: fonts[1]!,
    khmerRegular: fonts[2]!,
    khmerBold: fonts[3]!,
  })
  downloadBlob(report.fileName, new Blob([bytes as BlobPart], { type: 'application/pdf' }))
}
