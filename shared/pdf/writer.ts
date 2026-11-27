import type { Font, ShapedLine } from './fonts'

/**
 * A small PDF 1.7 writer for text, rules and filled paths: all a statement needs.
 * Coordinates are in points from the top-left corner.
 */

export const A4 = { width: 595.28, height: 841.89 }

/** `[red, green, blue]`, each 0 to 1. */
export type Color = [number, number, number]

export const hex = (value: string): Color =>
  [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as Color

const num = (value: number) => (Math.round(value * 1000) / 1000).toString()
const rgb = (color: Color) => color.map(num).join(' ')
const hex4 = (value: number) => value.toString(16).padStart(4, '0').toUpperCase()
const utf16 = (text: string) => {
  let out = ''
  for (let i = 0; i < text.length; i++) out += hex4(text.charCodeAt(i))
  return out
}

export class Page {
  readonly ops: string[] = []
  constructor(private readonly fonts: Map<Font, string>) {}

  private resource(font: Font): string {
    let name = this.fonts.get(font)
    if (!name) this.fonts.set(font, (name = `F${this.fonts.size + 1}`))
    return name
  }

  /** Draws a shaped line with its baseline at `y`. */
  text(line: ShapedLine, x: number, y: number, size: number, color: Color): void {
    let cursor = x
    for (const run of line.runs) {
      const name = this.resource(run.font)
      const unit = 1000 / run.font.upem
      const ops = [
        'BT',
        `/${name} ${num(size)} Tf`,
        `${rgb(color)} rg`,
        `1 0 0 1 ${num(cursor)} ${num(A4.height - y)} Tm`,
      ]
      // Positions are tracked in thousandths of the size, as the TJ operator expects.
      let pen = 0
      let target = 0
      let rise = 0
      let batch = ''
      const flush = () => {
        if (batch) ops.push(`[${batch}] TJ`)
        batch = ''
      }
      for (const glyph of run.glyphs) {
        const lift = (glyph.yOffset / run.font.upem) * size
        if (Math.abs(lift - rise) > 0.001) {
          flush()
          ops.push(`${num(lift)} Ts`)
          rise = lift
        }
        const at = target + glyph.xOffset * unit
        const shift = Math.round((pen - at) * 100) / 100
        if (shift) batch += `${shift} `
        batch += `<${hex4(glyph.id)}>`
        pen = pen - shift + run.font.width(glyph.id) * unit
        target += glyph.advance * unit
      }
      flush()
      if (rise) ops.push('0 Ts')
      ops.push('ET')
      // Complex scripts reorder glyphs; this records the text as typed, for copy and search.
      this.ops.push(`/Span <</ActualText <FEFF${utf16(run.text)}>>> BDC`, ...ops, 'EMC')
      cursor += run.width
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, color: Color, width = 0.6): void {
    this.ops.push(
      `${rgb(color)} RG ${num(width)} w ${num(x1)} ${num(A4.height - y1)} m ${num(x2)} ${num(A4.height - y2)} l S`,
    )
  }

  /** Raw path operators in a local coordinate system with y pointing down. */
  path(operators: string, x: number, y: number, scale: number): void {
    this.ops.push(
      `q ${num(scale)} 0 0 ${num(-scale)} ${num(x)} ${num(A4.height - y)} cm`,
      operators,
      'Q',
    )
  }
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

const encode = (text: string) => new TextEncoder().encode(text)

function toUnicodeMap(used: Map<number, string>): string {
  const entries = [...used].sort((a, b) => a[0] - b[0])
  const blocks: string[] = []
  for (let i = 0; i < entries.length; i += 100) {
    const slice = entries.slice(i, i + 100)
    blocks.push(
      `${slice.length} beginbfchar\n${slice.map(([id, text]) => `<${hex4(id)}> <${utf16(text) || '0020'}>`).join('\n')}\nendbfchar`,
    )
  }
  return [
    '/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
    '/CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def',
    '/CMapName /Adobe-Identity-UCS def /CMapType 2 def',
    '1 begincodespacerange <0000> <FFFF> endcodespacerange',
    ...blocks,
    'endcmap CMapName currentdict /CMap defineresource pop end end',
  ].join('\n')
}

export interface PdfInfo {
  title: string
  language: string
  created: Date
}

export class PdfWriter {
  private readonly fonts = new Map<Font, string>()
  readonly pages: Page[] = []

  addPage(): Page {
    const page = new Page(this.fonts)
    this.pages.push(page)
    return page
  }

  async save(info: PdfInfo): Promise<Uint8Array> {
    const objects: Uint8Array[][] = []
    const reserve = () => objects.push([])
    const set = (id: number, body: string) => (objects[id - 1] = [encode(body)])
    const add = (body: string) => {
      const id = reserve()
      set(id, body)
      return id
    }
    const addStream = async (data: Uint8Array, extra = '') => {
      const packed = await deflate(data)
      const id = reserve()
      objects[id - 1] = [
        encode(`<</Length ${packed.length} /Filter /FlateDecode${extra}>>\nstream\n`),
        packed,
        encode('\nendstream'),
      ]
      return id
    }

    const catalog = reserve()
    const pageTree = reserve()

    const resources: string[] = []
    for (const [font, name] of this.fonts) {
      const file = await addStream(font.data, ` /Length1 ${font.data.length}`)
      const scaled = (value: number) => Math.round((value * 1000) / font.upem)
      const base = `CCAAAA+${font.name}`
      const descriptor = add(
        `<</Type /FontDescriptor /FontName /${base} /Flags 4 /FontBBox [${font.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${scaled(font.ascender)} /Descent ${scaled(font.descender)} /CapHeight 710 /StemV 80 /FontFile2 ${file} 0 R>>`,
      )
      const widths = [...font.used.keys()]
        .sort((a, b) => a - b)
        .map((id) => `${id} [${scaled(font.width(id))}]`)
        .join(' ')
      const descendant = add(
        `<</Type /Font /Subtype /CIDFontType2 /BaseFont /${base} /CIDSystemInfo <</Registry (Adobe) /Ordering (Identity) /Supplement 0>> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap /Identity /W [${widths}]>>`,
      )
      const unicode = await addStream(encode(toUnicodeMap(font.used)))
      const type0 = add(
        `<</Type /Font /Subtype /Type0 /BaseFont /${base} /Encoding /Identity-H /DescendantFonts [${descendant} 0 R] /ToUnicode ${unicode} 0 R>>`,
      )
      resources.push(`/${name} ${type0} 0 R`)
    }
    const shared = add(`<</Font <<${resources.join(' ')}>>>>`)

    const kids: number[] = []
    for (const page of this.pages) {
      const content = await addStream(encode(page.ops.join('\n')))
      kids.push(
        add(
          `<</Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Resources ${shared} 0 R /Contents ${content} 0 R>>`,
        ),
      )
    }
    set(
      pageTree,
      `<</Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}]>>`,
    )
    set(
      catalog,
      `<</Type /Catalog /Pages ${pageTree} 0 R /Lang (${info.language}) /ViewerPreferences <</DisplayDocTitle true>>>>`,
    )
    const stamp = info.created.toISOString().replace(/[-:T]/g, '').slice(0, 14)
    const metadata = add(
      `<</Title <FEFF${utf16(info.title)}> /Producer (CashCompass) /CreationDate (D:${stamp}Z)>>`,
    )

    const chunks: Uint8Array[] = [encode('%PDF-1.7\n%âãÏÓ\n')]
    let offset = chunks[0]!.length
    const offsets: number[] = []
    const write = (chunk: Uint8Array) => {
      chunks.push(chunk)
      offset += chunk.length
    }
    objects.forEach((parts, index) => {
      offsets.push(offset)
      write(encode(`${index + 1} 0 obj\n`))
      parts.forEach(write)
      write(encode('\nendobj\n'))
    })
    const start = offset
    write(
      encode(
        `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${metadata} 0 R>>\nstartxref\n${start}\n%%EOF\n`,
      ),
    )

    const out = new Uint8Array(offset)
    let at = 0
    for (const chunk of chunks) {
      out.set(chunk, at)
      at += chunk.length
    }
    return out
  }
}
