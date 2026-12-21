import { SOURCE } from '../domain/definitions'
import { closestDate, weekdayIndex } from '../domain/dates'
import { fold, similarity } from '../domain/names'
import type { Person, PredefinedId } from '../domain/types'
import { DayBuilder, type ExtractionResult } from './result'

export interface Section { dateText: string; lines: string[] }

const roles = Object.entries(SOURCE.weekend.roles) as [PredefinedId, string[]][]
const months = SOURCE.months as Record<string, number>
const clean = (s: string) => s.replace(/['"“”‘’«»|]/g, '').replace(/\s+/g, ' ').trim()

export function parseDate(text: string, today: string): string | null {
  const named = /(\d{1,2})\s*(?:º|°)?\s*de\s+([a-zç]+)(?:\s+de\s+(\d{4}))?/i.exec(text)
  if (named && months[named[2].toLowerCase()]) {
    return closestDate(Number(named[1]), months[named[2].toLowerCase()], today, named[3] ? Number(named[3]) : undefined)
  }
  const numeric = /(\d{1,2})\s*[/\-.|\\]\s*(\d{1,2})(?:\s*[/\-.|\\]\s*(\d{4}|\d{2}))?/.exec(text)
  if (numeric) return closestDate(Number(numeric[1]), Number(numeric[2]), today, numeric[3] ? Number(numeric[3]) : undefined)
  // The slash can vanish or be read as a digit ("0612", "06112").
  const digits = /\d{4,5}/.exec(text.replace(/\s/g, ''))?.[0]
  return digits ? closestDate(Number(digits.slice(0, 2)), Number(digits.slice(-2)), today) : null
}

/** Finds the role a line starts with and what is left of the line. */
function readRole(line: string): { role: PredefinedId; rest: string } | null {
  const text = clean(line)
  const folded = fold(text)
  for (const [role, names] of roles) {
    for (const name of names) {
      const at = folded.indexOf(fold(name))
      if (at >= 0) return { role, rest: text.slice(at + name.length) }
    }
  }
  // One or two letters misread in the role itself.
  const first = text.split(/[\s:]/)[0] ?? ''
  for (const [role, names] of roles) {
    const short = names[names.length - 1]
    if (first.length >= 5 && similarity(fold(first), short) >= 0.8) return { role, rest: text.slice(first.length) }
  }
  return null
}

function readName(role: PredefinedId, rest: string): string {
  let name = rest.replace(/^\s*(?:de\s+)?(?:a\s+)?sentinela/i, '').replace(/^[\s:;.,\-–—_=]+/, '')
  if (role === 'speaker') name = name.split(/\s*[-–—(]\s*/)[0].split(new RegExp(SOURCE.weekend.congregation, 'i'))[0]
  return name.replace(/[^\p{L}.\s'-]/gu, ' ').replace(/\s+/g, ' ').replace(/[\s.\-]+$/, '').trim()
}

export function parseWeekend(sections: Section[], people: Person[], today: string): ExtractionResult {
  const problems: string[] = []
  const builders = new Map<string, DayBuilder>()
  sections.forEach((section, i) => {
    const date = parseDate(section.dateText, today)
    const found = section.lines.map(readRole).filter((r) => r !== null)
    if (!date) {
      // Coloured bars without any role under them are decoration, not a meeting.
      if (found.length) problems.push(`Meeting ${i + 1} in the image has no readable date, so it was left out.`)
      return
    }
    const day = builders.get(date) ?? new DayBuilder(date, 'weekend', people)
    builders.set(date, day)
    for (const { role, rest } of found) {
      const name = readName(role, rest)
      if (name.length > 2) day.add(role, name)
    }
  })
  if (!builders.size) problems.push('No dates were found in the image.')
  const days = [...builders.values()].map((b) => b.build())
  for (const day of days) {
    const weekday = weekdayIndex(day.date)
    if (weekday !== 0 && weekday !== 6) problems.push(`A date read from the image (${day.date.slice(8)}/${day.date.slice(5, 7)}) is not on a weekend. Check it.`)
  }
  return { days, problems }
}

/** Without coloured bars, a new meeting starts at each line that carries a date. */
export function sectionsFromLines(lines: string[], today: string): Section[] {
  const sections: Section[] = []
  for (const line of lines) {
    const hasDate = /\d{1,2}\s*[/\-.]\s*\d{1,2}|\d{1,2}\s*de\s+[a-zç]{4,}/i.test(line) && !readRole(line) && parseDate(line, today)
    if (hasDate) sections.push({ dateText: line, lines: [] })
    else sections[sections.length - 1]?.lines.push(line)
  }
  return sections
}
