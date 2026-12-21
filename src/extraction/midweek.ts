import { SOURCE } from '../domain/definitions'
import { closestDate } from '../domain/dates'
import { findPerson, firstName, fold, similarity } from '../domain/names'
import type { Person } from '../domain/types'
import { DayBuilder, type ExtractionResult } from './result'

/** A run of text on the page. `blank` marks whitespace found between two runs. */
export interface TextPiece { text: string; x0: number; x1: number; top: number }

const COLUMN_GAP = 15
/** Two people side by side can be much closer than a title and a name. */
const PAIR_GAP = 6
const WORD_GAP = 3
const LINE_TOLERANCE = 5
const words = SOURCE.midweek
const months = SOURCE.months as Record<string, number>

export function groupLines(pieces: TextPiece[]): TextPiece[][] {
  const lines: TextPiece[][] = []
  let top = NaN
  for (const piece of [...pieces].sort((a, b) => a.top - b.top)) {
    if (!lines.length || Math.abs(piece.top - top) > LINE_TOLERANCE) {
      lines.push([])
      top = piece.top
    }
    lines[lines.length - 1].push(piece)
  }
  return lines.map((l) => l.sort((a, b) => a.x0 - b.x0))
}

/** Splits a line where the horizontal gap is too wide to be a space between words. */
export function splitColumns(line: TextPiece[], gap = COLUMN_GAP): string[] {
  const columns: string[] = []
  let text = '', end = NaN, pendingSpace = false
  for (const piece of line) {
    if (!piece.text.trim()) { pendingSpace = true; continue }
    if (text && piece.x0 - end > gap) {
      columns.push(text)
      text = ''
    } else if (text && (pendingSpace || piece.x0 - end > WORD_GAP)) {
      text += ' '
    }
    text += piece.text
    end = piece.x1
    pendingSpace = false
  }
  if (text) columns.push(text)
  return columns.flatMap((c) => c.split(/\s{4,}/)).map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

/** The number of a part can sit in a column of its own. */
const withoutNumber = (columns: string[]) =>
  columns.length > 1 && /^\d+\s*\.?$/.test(columns[0]) ? columns.slice(1) : columns

const labels = new RegExp(`^(?:${words.labels.join('|')})\\s*:?\\s*`, 'i')
const stripLabel = (cell: string) => cell.replace(labels, '').trim()

function looksLikeName(cell: string) {
  if (/\d/.test(cell) || /[():;?!“”"]/.test(cell)) return false
  const parts = cell.split(' ')
  return parts.length <= 6 && /^\p{Lu}/u.test(cell)
}

/** Cells after the description: labels and durations removed, "A / B" split in two. */
const nameCells = (cells: string[]) =>
  cells.map(stripLabel).flatMap((c) => c.split(/\s*[/&|]\s*/)).map((c) => c.trim()).filter((c) => c && looksLikeName(c))

/** When theme and name share a column, the name is whatever known person ends the text. */
function trailingName(text: string, people: Person[]): string | null {
  const parts = text.split(' ')
  for (const n of [3, 2, 1]) {
    if (parts.length < n) continue
    const candidate = parts.slice(-n).join(' ')
    if (candidate.length >= 3 && findPerson(candidate, people)) return candidate
  }
  return null
}

/** A lone first name may be misspelled in the file. */
function closeFirstName(cell: string, people: Person[]): string | null {
  if (cell.includes(' ') || cell.length < 3) return null
  const hit = people.find((p) => firstName(p.name).length >= 3 && similarity(fold(cell), fold(firstName(p.name))) > 0.8)
  return hit?.name ?? null
}

export function parseMidweek(pages: TextPiece[][], people: Person[], today: string): ExtractionResult {
  const builders = new Map<string, DayBuilder>()
  let day: DayBuilder | null = null
  let section: 'opening' | 'treasures' | 'gems' | 'ministry' | 'living' | 'closing' = 'opening'
  let sectionStarted = false

  const datePattern = /(\d{1,2})\s+de\s+([A-Za-zçÇ]+)(?:\s+de\s+(\d{4}))?/i
  const after = (pattern: RegExp, columns: string[]) => {
    const i = columns.findIndex((c) => pattern.test(c))
    if (i < 0) return null
    const rest = columns[i].slice(columns[i].search(pattern)).replace(pattern, '').trim()
    return rest || columns[i + 1] || null
  }
  const chairman = new RegExp(`${words.chairman}\\s*:?`)
  const prayerWithColon = new RegExp(`${words.prayer}\\s*:`, 'i')
  const prayerInside = new RegExp(`(?:^|\\s)${words.prayer}(?=\\s|$)`, 'i')
  const songAndPrayer = new RegExp(`${words.song}\\s+\\d+\\s+e\\s+${words.prayer}\\s*:?`, 'i')
  const study = new RegExp(words.bibleStudy, 'i')

  /** One person at the right-hand end of the line. */
  const lastName = (columns: string[]): string[] => {
    const cells = columns.slice(1).map(stripLabel).filter(Boolean)
    if (cells.length) {
      const last = cells[cells.length - 1]
      const spelled = closeFirstName(last, people)
      return spelled && !findPerson(last, people) ? [last, spelled] : [last]
    }
    const tail = trailingName(columns[0] ?? '', people)
    return tail ? [tail] : []
  }

  for (const page of pages) {
    for (const line of groupLines(page)) {
      const columns = withoutNumber(splitColumns(line))
      const pairs = () => withoutNumber(splitColumns(line, PAIR_GAP))
      const text = columns.join(' ')
      if (!text) continue

      const date = datePattern.exec(text)
      const month = date && months[date[2].toLowerCase()]
      if (date && month) {
        const iso = closestDate(Number(date[1]), month, today, date[3] ? Number(date[3]) : undefined)
        if (iso) {
          day = builders.get(iso) ?? new DayBuilder(iso, 'midweek', people)
          builders.set(iso, day)
          section = 'opening'
        }
      }
      if (!day) continue

      // More than one thing can share the opening lines, so these do not exclude each other.
      let handled = false
      if (section === 'opening' && chairman.test(text)) {
        const name = after(chairman, columns)
        const chair = name?.split(prayerInside)[0].trim()
        if (chair && looksLikeName(chair)) day.add('midweekChairman', chair)
        handled = true
      }
      if (section === 'opening') {
        const name = prayerWithColon.test(text) ? after(prayerWithColon, columns) : prayerInside.test(text) ? after(prayerInside, columns) : null
        if (name && looksLikeName(name)) day.add('openingPrayer', name)
        if (name) handled = true
      }

      if (text.includes(words.treasures)) { section = 'treasures'; sectionStarted = true; continue }
      if (text.includes(words.fieldMinistry)) { section = 'ministry'; sectionStarted = true; continue }
      if (text.includes(words.living)) { section = 'living'; sectionStarted = true; continue }
      if (handled) continue

      if (text.includes(words.spiritualGems)) {
        section = 'gems'
        day.add('spiritualGems', ...lastName(columns))
        continue
      }
      if (text.includes(words.bibleReading)) {
        section = 'gems'
        day.add('bibleReading', ...lastName(columns))
        continue
      }
      // The title of a ministry part can also mention a Bible study.
      if (study.test(text) && section === 'living') {
        section = 'closing'
        const names = nameCells(pairs().filter((c) => !study.test(c)))
        if (names[0]) day.add('bibleStudy', names[0])
        else {
          const tail = trailingName(columns[columns.length - 1], people)
          if (tail) day.add('bibleStudy', tail)
        }
        if (names[1]) day.add('bibleStudyReader', names[1])
        continue
      }

      if (section === 'living' || section === 'closing') {
        const startsWithPrayer = new RegExp(`^${words.prayer}(?=\\s|:|$)`, 'i')
        const pattern = songAndPrayer.test(text) ? songAndPrayer
          : prayerWithColon.test(text) ? prayerWithColon
          : startsWithPrayer.test(text) ? startsWithPrayer : null
        if (pattern) {
          const name = after(pattern, columns)
          if (name && !name.includes(words.comments)) day.add('finalPrayer', name)
          continue
        }
      }

      if (section === 'treasures') {
        const names = lastName(columns)
        // Wrapped lines of the theme must not displace the speaker already found.
        if (names.length && (columns.length === 1 || looksLikeName(names[0]))) day.add('treasures', ...names)
      } else if (section === 'ministry') {
        for (const cell of nameCells(pairs().slice(1))) {
          // Names that touch each other come out as one piece of text.
          const inside = people.filter((p) => p.name.trim().includes(' ') && fold(cell).includes(fold(p.name)))
          for (const name of inside.length ? inside.map((p) => p.name) : [cell]) day.add('fieldMinistry', name)
        }
      } else if (section === 'living') {
        const names = lastName(columns)
        if (names.length && (columns.length === 1 || looksLikeName(names[0]))) day.add('livingAsChristians', ...names)
      }
    }
  }

  const problems: string[] = []
  if (!builders.size) {
    problems.push(pages.every((p) => !p.length)
      ? 'The PDF has no readable text. It may be a scanned picture.'
      : 'No dates were found in the PDF.')
  } else if (!sectionStarted) {
    problems.push('The PDF has dates, but none of the expected meeting parts.')
  }
  return { days: [...builders.values()].map((b) => b.build()), problems }
}
