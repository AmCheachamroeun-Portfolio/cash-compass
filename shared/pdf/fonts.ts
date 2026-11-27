import * as hb from 'harfbuzzjs'

/**
 * Text shaping with HarfBuzz, the engine browsers use. Khmer reorders vowels and stacks
 * subscript consonants, which character-by-character PDF libraries cannot do.
 */

export interface Glyph {
  id: number
  /** All in font units. */
  advance: number
  xOffset: number
  yOffset: number
}

export class Font {
  private readonly face: hb.Face
  private readonly font: hb.Font
  readonly upem: number
  readonly ascender: number
  readonly descender: number
  /** `[xMin, yMin, xMax, yMax]` in thousandths of the type size. */
  readonly bbox: [number, number, number, number]
  /** Glyphs drawn so far, with the text each stands for. */
  readonly used = new Map<number, string>()

  constructor(
    readonly name: string,
    readonly data: Uint8Array,
    private readonly features: string[] = [],
  ) {
    this.face = new hb.Face(new hb.Blob(data), 0)
    this.font = new hb.Font(this.face)
    this.upem = this.face.upem
    const extents = this.font.hExtents()
    this.ascender = extents.ascender
    this.descender = extents.descender
    const head = this.face.referenceTable('head')!
    const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
    const scaled = (offset: number) => Math.round((view.getInt16(offset) * 1000) / this.upem)
    this.bbox = [scaled(36), scaled(38), scaled(40), scaled(42)]
  }

  has(codePoint: number): boolean {
    return !!this.font.nominalGlyph(codePoint)
  }

  /** The advance PDF viewers assume for a glyph, in font units. */
  width(glyph: number): number {
    return this.font.glyphHAdvance(glyph)
  }

  shape(text: string): Glyph[] {
    const buffer = new hb.Buffer()
    buffer.addText(text)
    buffer.guessSegmentProperties()
    hb.shape(
      this.font,
      buffer,
      this.features.map((tag) => new hb.Feature(tag, 1)),
    )
    const shaped = buffer.getGlyphInfosAndPositions()
    // Cluster values are UTF-16 offsets; each marks where the next piece of text begins.
    const starts = [...new Set(shaped.map((g) => g.cluster))].sort((a, b) => a - b)
    return shaped.map((g) => {
      if (!this.used.has(g.codepoint)) {
        const next = starts[starts.indexOf(g.cluster) + 1] ?? text.length
        this.used.set(g.codepoint, text.slice(g.cluster, next))
      }
      return {
        id: g.codepoint,
        advance: g.xAdvance ?? 0,
        xOffset: g.xOffset ?? 0,
        yOffset: g.yOffset ?? 0,
      }
    })
  }
}

export type Weight = 'regular' | 'bold'

/** A Latin face and a Khmer face per weight. */
export type FontSet = Record<Weight, { latin: Font; khmer: Font }>

export interface FontFiles {
  latinRegular: Uint8Array
  latinBold: Uint8Array
  khmerRegular: Uint8Array
  khmerBold: Uint8Array
}

export const loadFontSet = (files: FontFiles): FontSet => ({
  regular: {
    // Tabular figures keep columns of money aligned.
    latin: new Font('Geist-Regular', files.latinRegular, ['tnum']),
    khmer: new Font('NotoSansKhmer-Regular', files.khmerRegular),
  },
  bold: {
    latin: new Font('Geist-SemiBold', files.latinBold, ['tnum']),
    khmer: new Font('NotoSansKhmer-SemiBold', files.khmerBold),
  },
})

export interface Run {
  font: Font
  text: string
}

const isKhmer = (code: number) =>
  (code >= 0x1780 && code <= 0x17ff) || (code >= 0x19e0 && code <= 0x19ff)
/** Joiners and spaces that belong to whichever script surrounds them. */
const isInherited = (code: number) => (code >= 0x200b && code <= 0x200d) || code === 0x25cc

const MISSING = '□'

/** Splits text by the font that can draw it. `replaced` reports unsupported characters. */
export function toRuns(
  text: string,
  fonts: FontSet,
  weight: Weight,
): { runs: Run[]; replaced: boolean } {
  const { latin, khmer } = fonts[weight]
  const runs: Run[] = []
  let replaced = false
  for (const original of text.replace(/\s+/g, ' ')) {
    const code = original.codePointAt(0)!
    let char = original
    let font: Font
    if (isKhmer(code)) font = khmer
    else if (isInherited(code) && runs.length) font = runs.at(-1)!.font
    else if (latin.has(code)) font = latin
    else if (khmer.has(code)) font = khmer
    else {
      replaced = true
      font = latin.has(MISSING.codePointAt(0)!) ? latin : khmer
      char = font.has(MISSING.codePointAt(0)!) ? MISSING : '?'
    }
    const last = runs.at(-1)
    if (last?.font === font) last.text += char
    else runs.push({ font, text: char })
  }
  return { runs, replaced }
}

export interface ShapedRun {
  font: Font
  text: string
  glyphs: Glyph[]
  width: number
}

export interface ShapedLine {
  runs: ShapedRun[]
  width: number
}

export function shapeLine(text: string, fonts: FontSet, weight: Weight, size: number): ShapedLine {
  const runs = toRuns(text, fonts, weight).runs.map(({ font, text }) => {
    const glyphs = font.shape(text)
    const units = glyphs.reduce((sum, g) => sum + g.advance, 0)
    return { font, text, glyphs, width: (units / font.upem) * size }
  })
  return { runs, width: runs.reduce((sum, r) => sum + r.width, 0) }
}

/** Graphemes, keeping a Khmer subscript sign with the consonant that follows it. */
function clusters(text: string, language: string): string[] {
  const parts: string[] = []
  for (const { segment } of new Intl.Segmenter(language, { granularity: 'grapheme' }).segment(
    text,
  )) {
    if (parts.at(-1)?.endsWith('្')) parts[parts.length - 1] += segment
    else parts.push(segment)
  }
  return parts
}

/**
 * Breaks text into lines no wider than `maxWidth`. Khmer is written without spaces
 * between words, so break points come from the platform's word segmenter.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (value: string) => number,
  language: string,
): string[] {
  const words = [...new Intl.Segmenter(language, { granularity: 'word' }).segment(text.trim())].map(
    (s) => s.segment,
  )
  const lines: string[] = []
  let line = ''
  const push = () => {
    if (line.trim()) lines.push(line.trim())
    line = ''
  }
  for (const word of words) {
    const joined = line + word
    // Closing punctuation stays on the line it ends.
    if (measure(joined.trimEnd()) <= maxWidth || /^[.,;:!?%)\]។៕៖]+$/.test(word)) {
      line = joined
      continue
    }
    push()
    if (measure(word.trim()) <= maxWidth) {
      line = word
      continue
    }
    for (const part of clusters(word, language)) {
      if (line && measure(line + part) > maxWidth) push()
      line += part
    }
  }
  push()
  return lines.length ? lines : ['']
}
