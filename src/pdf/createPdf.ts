import fontkit from '@pdf-lib/fontkit'
import { LineCapStyle, PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { findIssues } from '../domain/conflicts'
import { ASSIGNMENTS, PRINTED, predefinedRole } from '../domain/definitions'
import { printedDate, printedPeriod, printedWeekday } from '../domain/dates'
import { countsOf, personIn, slotsFor, type Slot } from '../domain/slots'
import { scheduleNames } from '../domain/names'
import type { Config, Schedule } from '../domain/types'
import { iconPath } from '../ui/icons'

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255)
const TEAL = hex('#0c8091'), PETROL = hex('#0a3f4a'), GREY = hex('#5c6b70'), WHITE = rgb(1, 1, 1)
const DATE = hex('#5f7177'), ROWS = [hex('#f4f7f8'), hex('#e6edee')]

const A4 = [595.28, 841.89], MARGIN = 42.5, DATE_WIDTH = 92
/** From this many columns on, the page is turned sideways. */
const WIDE = 6
const HEAD = 38, ROW = 36, GAP = 2, NOTE = 14

// Alternate letter shapes would be drawn with the width of the wrong letter.
const PLAIN = { calt: false, clig: false, liga: false, rlig: false, ccmp: false, locl: false }

async function font(name: string) {
  const response = await fetch(new URL(`fonts/${name}.ttf`, document.baseURI))
  return response.arrayBuffer()
}

function fit(text: string, f: PDFFont, size: number, width: number) {
  while (size > 7 && f.widthOfTextAtSize(text, size) > width) size -= 0.5
  return size
}

function wrap(text: string, f: PDFFont, size: number, width: number): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && f.widthOfTextAtSize(`${last} ${word}`, size) <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

/** Lines printed under the table: which other role each marked person has that day. */
export function overlapNotes(schedule: Schedule, slots: Slot[], names: Record<string, string>): string[] {
  const notes = findIssues(schedule.days, slots).filter((i) => i.overlap && i.personId).map((i) =>
    PRINTED.overlapNote.replace('{date}', printedDate(i.day.date)).replace('{name}', names[i.personId!] ?? PRINTED.removedPerson)
      .replace('{roles}', i.overlap!.roles.map((r) => predefinedRole(r).name).join(` ${PRINTED.and} `)))
  return [...new Set(notes)]
}

export async function createPdf(schedule: Schedule, config: Config, loadFont = font): Promise<Uint8Array> {
  const names = { ...schedule.names, ...scheduleNames(config.people) }
  const slots = slotsFor(countsOf(schedule.days, config.needed))
  const [short, long] = A4
  const PAGE = slots.length >= WIDE ? { w: long, h: short } : { w: short, h: long }
  const WIDTH = PAGE.w - MARGIN * 2
  const COLUMN = (WIDTH - DATE_WIDTH) / slots.length

  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const [display, body, strong] = await Promise.all(
    ['Gabarito_700Bold', 'Onest_400Regular', 'Onest_600SemiBold'].map(async (n) => pdf.embedFont(await loadFont(n), { features: PLAIN })))
  const title = config.title.trim() || PRINTED.defaultTitle
  const period = printedPeriod(schedule.days.map((d) => d.date))
  pdf.setTitle(`${title}, ${period}`)
  pdf.setCreator('Smart Assignments')

  let page!: PDFPage
  let y = 0
  const text = (value: string, x: number, at: number, f: PDFFont, size: number, color = GREY) => page.drawText(value, { x, y: at, font: f, size, color })
  const centred = (value: string, x: number, width: number, at: number, f: PDFFont, size: number, color = GREY) =>
    text(value, x + (width - f.widthOfTextAtSize(value, size)) / 2, at, f, size, color)

  const newPage = () => {
    page = pdf.addPage([PAGE.w, PAGE.h])
    y = PAGE.h - MARGIN - 20
    const subtitle = config.subtitle.trim()
    const subtitleSize = fit(subtitle, strong, 10, WIDTH * 0.4)
    const subtitleWidth = strong.widthOfTextAtSize(subtitle, subtitleSize)
    if (subtitle) text(subtitle, MARGIN + WIDTH - subtitleWidth, y, strong, subtitleSize)
    text(title, MARGIN, y, display, fit(title, display, 24, WIDTH - subtitleWidth - 16), TEAL)
    y -= 22
    text(period, MARGIN, y, strong, 13)
    y -= 18
  }
  const tableHead = () => {
    page.drawRectangle({ x: MARGIN + DATE_WIDTH, y: y - HEAD, width: WIDTH - DATE_WIDTH, height: HEAD, color: TEAL })
    let first = 0
    ASSIGNMENTS.forEach((a) => {
      const span = slots.filter((s) => s.role === a.id).length * COLUMN
      if (!span) return
      const x = MARGIN + DATE_WIDTH + first
      const size = fit(a.name, strong, 12, span - 30)
      const width = strong.widthOfTextAtSize(a.name, size)
      const left = x + (span - width - 18) / 2
      page.drawSvgPath(iconPath(a.icon), { x: left, y: y - HEAD / 2 + 7, scale: 14 / 24, borderColor: WHITE, borderWidth: 1.8, borderLineCap: LineCapStyle.Round })
      text(a.name, left + 18, y - HEAD / 2 - size * 0.35, strong, size, WHITE)
      if (first) page.drawRectangle({ x: x - GAP, y: y - HEAD, width: GAP, height: HEAD, color: WHITE })
      first += span
    })
    y -= HEAD + GAP
  }

  newPage()
  tableHead()
  const issues = new Set(findIssues(schedule.days, slots).filter((i) => i.overlap).map((i) => i.day.id + i.slot.role + i.slot.index))
  schedule.days.forEach((day, n) => {
    if (y - ROW < MARGIN) { newPage(); tableHead() }
    page.drawRectangle({ x: MARGIN, y: y - ROW, width: DATE_WIDTH - GAP, height: ROW, color: DATE })
    const date = printedDate(day.date)
    const right = MARGIN + DATE_WIDTH - GAP - 9
    text(date, right - display.widthOfTextAtSize(date, 16), y - 18, display, 16, WHITE)
    const weekday = printedWeekday(day.date)
    text(weekday, right - body.widthOfTextAtSize(weekday, 8.5), y - 29, body, 8.5, WHITE)
    if (day.noMeeting) {
      const x = MARGIN + DATE_WIDTH, width = WIDTH - DATE_WIDTH
      const reason = day.noMeeting.reason || PRINTED.noMeeting
      page.drawRectangle({ x, y: y - ROW, width, height: ROW, color: ROWS[n % 2] })
      const size = fit(reason, body, 13, width - 24)
      centred(reason, x, width, y - ROW / 2 - size * 0.35, body, size)
    } else slots.forEach((slot, i) => {
      const x = MARGIN + DATE_WIDTH + i * COLUMN
      page.drawRectangle({ x, y: y - ROW, width: COLUMN - (i < slots.length - 1 ? GAP : 0), height: ROW, color: ROWS[n % 2] })
      const id = personIn(day, slot)
      const name = id ? (names[id] ?? PRINTED.removedPerson) + (issues.has(day.id + slot.role + slot.index) ? ' *' : '') : '-'
      const size = fit(name, strong, 13, COLUMN - 12)
      centred(name, x, COLUMN - GAP, y - ROW / 2 - size * 0.35, strong, size, PETROL)
    })
    y -= ROW + GAP
  })

  const notes = overlapNotes(schedule, slots, names).flatMap((note) => wrap(note, body, 9.5, WIDTH))
  y -= 14
  for (const line of notes) {
    if (y < MARGIN) newPage()
    text(line, MARGIN, y, body, 9.5)
    y -= NOTE
  }
  return pdf.save()
}
