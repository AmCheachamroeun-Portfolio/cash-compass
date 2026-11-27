import { intlTag } from '../i18n'
import type { ReportDocument, ReportSection } from '../report/document'
import { loadFontSet, shapeLine, toRuns, wrapText, type FontFiles, type Weight } from './fonts'
import { A4, PdfWriter, hex, type Color, type Page } from './writer'

const INK = hex('#171b19')
const MUTED = hex('#5f655e')
const RULE = hex('#e3e4df')
const STRONG_RULE = hex('#9ea29b')
const PINE = hex('#13564a')
const POSITIVE = hex('#13564a')
const NEGATIVE = hex('#a32a22')

const MARGIN = 44
const WIDTH = A4.width - MARGIN * 2
const BOTTOM = A4.height - 58
const CELL_GAP = 8

/** The compass mark, drawn in a 32 unit square. */
const mark = (() => {
  const k = 0.5523 * 12.5
  const circle = `28.5 16 m 28.5 ${16 + k} ${16 + k} 28.5 16 28.5 c ${16 - k} 28.5 3.5 ${16 + k} 3.5 16 c 3.5 ${16 - k} ${16 - k} 3.5 16 3.5 c ${16 + k} 3.5 28.5 ${16 - k} 28.5 16 c S`
  return [
    `0.075 0.337 0.29 RG 2.4 w [16.43 3.2] 18.03 d ${circle}`,
    '0.075 0.337 0.29 rg 9.6 22.4 m 13.9 13.9 l 18.1 18.1 l f',
    '0.718 0.537 0.235 rg 22.4 9.6 m 18.1 18.1 l 13.9 13.9 l f',
  ].join('\n')
})()

interface TextStyle {
  size: number
  weight?: Weight
  color?: Color
}

/** Lays the report out on A4 pages. */
export async function renderReportPdf(
  report: ReportDocument,
  fontFiles: FontFiles,
  created = new Date(),
): Promise<Uint8Array> {
  const fonts = loadFontSet(fontFiles)
  const pdf = new PdfWriter()
  const language = intlTag(report.language)
  // Khmer stacks marks above and below the line and needs more room.
  const leading = report.language === 'km' ? 1.75 : 1.4

  let page: Page = pdf.addPage()
  let y = MARGIN
  let replaced = false

  const shape = (value: string, { size, weight = 'regular' }: TextStyle) =>
    shapeLine(value, fonts, weight, size)
  const measure = (style: TextStyle) => (value: string) => shape(value, style).width
  const wrap = (value: string, width: number, style: TextStyle) => {
    replaced ||= toRuns(value, fonts, style.weight ?? 'regular').replaced
    return wrapText(value, width, measure(style), language)
  }
  const lineHeight = (style: TextStyle) => style.size * leading
  /** Distance from the top of a line box down to the baseline. */
  const baseline = (style: TextStyle) => (lineHeight(style) + style.size * 0.7) / 2

  /** Draws one line inside a box whose top is `top`. */
  function put(
    value: string,
    x: number,
    top: number,
    style: TextStyle,
    align: 'start' | 'end' = 'start',
    width = 0,
    on: Page = page,
  ) {
    const line = shape(value, style)
    const left = align === 'end' ? x + width - line.width : x
    on.text(line, left, top + baseline(style), style.size, style.color ?? INK)
  }

  function paragraph(value: string, style: TextStyle, width = WIDTH, gap = 0) {
    for (const line of wrap(value, width, style)) {
      ensure(lineHeight(style))
      put(line, MARGIN, y, style)
      y += lineHeight(style)
    }
    y += gap
  }

  function newPage() {
    page = pdf.addPage()
    y = MARGIN
  }
  function ensure(height: number) {
    if (y + height > BOTTOM) newPage()
  }

  // Heading ---------------------------------------------------------------
  page.path(mark, MARGIN, y, 0.62)
  put('CashCompass', MARGIN + 27, y + 1, { size: 11.5, weight: 'bold', color: PINE })
  if (report.notice) {
    put(report.notice, MARGIN, y + 2, { size: 8.5, color: MUTED }, 'end', WIDTH)
  }
  y += 38
  paragraph(report.title, { size: 21, weight: 'bold' })
  paragraph(report.period, { size: 11.5 }, WIDTH, 4)
  paragraph(report.meta.join('  ·  '), { size: 8.5, color: MUTED }, WIDTH, 10)
  page.line(MARGIN, y, MARGIN + WIDTH, y, INK, 0.9)
  y += 14

  // Headline figures ------------------------------------------------------
  const column = WIDTH / 3
  const label: TextStyle = { size: 8.5, color: MUTED }
  const note: TextStyle = { size: 7.5, color: MUTED }
  paragraph(report.summaryTitle, { size: 11.5, weight: 'bold' }, WIDTH, 4)
  for (let start = 0; start < report.figures.length; start += 3) {
    const row = report.figures.slice(start, start + 3)
    let height = 0
    row.forEach((figure, i) => {
      const x = MARGIN + i * column
      let top = y
      for (const line of wrap(figure.label, column - CELL_GAP, label)) {
        put(line, x, top, label)
        top += lineHeight(label)
      }
      const value: TextStyle = {
        size: 15,
        weight: 'bold',
        color: figure.tone === 'negative' ? NEGATIVE : figure.tone === 'positive' ? POSITIVE : INK,
      }
      const natural = measure(value)(figure.value)
      if (natural > column - CELL_GAP) value.size *= (column - CELL_GAP) / natural
      put(figure.value, x, top, value)
      top += lineHeight(value)
      if (figure.note) {
        for (const line of wrap(figure.note, column - CELL_GAP, note)) {
          put(line, x, top, note)
          top += lineHeight(note)
        }
      }
      height = Math.max(height, top - y)
    })
    y += height + 6
    page.line(MARGIN, y, MARGIN + WIDTH, y, RULE)
    y += 8
  }

  // Tables ----------------------------------------------------------------
  function table(section: ReportSection) {
    const size = section.columns.length > 5 ? 8 : 8.5
    const head: TextStyle = { size: 7.5, weight: 'bold', color: MUTED }
    const total = section.columns.reduce((sum, c) => sum + c.width, 0)
    let x = MARGIN
    const columns = section.columns.map((c) => {
      const width = (c.width / total) * WIDTH
      const placed = { ...c, x, inner: width - CELL_GAP }
      x += width
      return placed
    })

    /** Text columns wrap. Numbers stay on one line and shrink if they must. */
    const layout = (cells: string[], style: TextStyle) =>
      cells.map((cell, i) => {
        const { inner, align } = columns[i]!
        const natural = measure(style)(cell)
        if (align === 'end' && natural > inner && !cell.includes(' → ')) {
          return { lines: [cell], style: { ...style, size: style.size * (inner / natural) } }
        }
        return { lines: wrap(cell, inner, style), style }
      })
    const heightOf = (cells: ReturnType<typeof layout>, style: TextStyle) =>
      Math.max(...cells.map((c) => c.lines.length)) * lineHeight(style) + 5
    const draw = (cells: ReturnType<typeof layout>, style: TextStyle, bottomAlign = false) => {
      const height = heightOf(cells, style)
      cells.forEach((cell, i) => {
        const { x, inner, align } = columns[i]!
        const spare = bottomAlign ? height - 5 - cell.lines.length * lineHeight(style) : 0
        cell.lines.forEach((value, n) => {
          const top = y + 2.5 + spare + n * lineHeight(style)
          // The last column ends at the right margin.
          const width = i === columns.length - 1 && align === 'end' ? inner + CELL_GAP : inner
          put(value, x, top, cell.style, align, width)
        })
      })
      y += height
    }

    const heading: TextStyle = { size: 11.5, weight: 'bold' }
    const header = layout(
      columns.map((c) => c.label),
      head,
    )
    const rows = section.rows.map((row) => {
      const style: TextStyle = { size, weight: row.strong ? 'bold' : 'regular' }
      return { cells: layout(row.cells, style), style, strong: row.strong }
    })
    const noteLines = section.note ? wrap(section.note, WIDTH, note).length : 0
    // A heading is never left alone at the foot of a page.
    const opening =
      lineHeight(heading) +
      noteLines * lineHeight(note) +
      (rows[0] ? heightOf(header, head) + heightOf(rows[0].cells, rows[0].style) : 20)

    y += 12
    ensure(opening)
    paragraph(section.title, heading)
    if (section.note) paragraph(section.note, note, WIDTH, 2)
    if (!rows.length) {
      paragraph(section.empty ?? '', { size: 8.5, color: MUTED })
      return
    }
    const drawHeader = () => {
      draw(header, head, true)
      page.line(MARGIN, y, MARGIN + WIDTH, y, STRONG_RULE)
    }
    drawHeader()
    rows.forEach((row, index) => {
      if (y + heightOf(row.cells, row.style) > BOTTOM) {
        newPage()
        paragraph(section.title, { size: 9, weight: 'bold', color: MUTED }, WIDTH, 2)
        drawHeader()
      } else if (index > 0) {
        page.line(MARGIN, y, MARGIN + WIDTH, y, row.strong ? STRONG_RULE : RULE)
      }
      draw(row.cells, row.style)
    })
    page.line(MARGIN, y, MARGIN + WIDTH, y, STRONG_RULE)
  }

  report.sections.forEach(table)

  // Notes -----------------------------------------------------------------
  y += 16
  const small: TextStyle = { size: 7.5, color: MUTED }
  for (const footnote of report.footnotes) paragraph(footnote, small, WIDTH, 3)
  if (replaced) paragraph(report.glyphNote, small)

  // Page footers, once the page count is known ------------------------------
  const footer: TextStyle = { size: 7.5, color: MUTED }
  pdf.pages.forEach((current, index) => {
    const top = A4.height - 40
    current.line(MARGIN, top - 4, MARGIN + WIDTH, top - 4, RULE)
    put(`CashCompass  ·  ${report.period}`, MARGIN, top, footer, 'start', 0, current)
    put(report.pageLabel(index + 1, pdf.pages.length), MARGIN, top, footer, 'end', WIDTH, current)
  })

  return pdf.save({
    title: `${report.title} · ${report.period}`,
    language,
    created,
  })
}
