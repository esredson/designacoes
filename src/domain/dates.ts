import { PRINTED } from './definitions'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const pad = (n: number) => String(n).padStart(2, '0')
export const toIso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

export function parseIso(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

export function isValidDate(y: number, m: number, d: number) {
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function todayIso(now = new Date()) {
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

const utc = (iso: string) => {
  const { y, m, d } = parseIso(iso)
  return Date.UTC(y, m - 1, d)
}

export const weekdayIndex = (iso: string) => new Date(utc(iso)).getUTCDay()
export const weekdayName = (iso: string) => WEEKDAYS[weekdayIndex(iso)]
export const monthName = (m: number) => MONTHS[m - 1]
export const dayNumber = (iso: string) => parseIso(iso).d
export const shortDate = (iso: string) => {
  const { m, d } = parseIso(iso)
  return `${weekdayName(iso).slice(0, 3)} ${d} ${monthName(m).slice(0, 3)}`
}

/** The attached files leave the year out, so the closest matching date to today wins. */
export function closestDate(day: number, month: number, today: string, year?: number): string | null {
  if (year !== undefined) {
    const full = year < 100 ? 2000 + year : year
    return isValidDate(full, month, day) ? toIso(full, month, day) : null
  }
  const now = utc(today)
  let best: string | null = null
  for (const y of [-1, 0, 1].map((o) => parseIso(today).y + o)) {
    if (!isValidDate(y, month, day)) continue
    const iso = toIso(y, month, day)
    if (best === null || Math.abs(utc(iso) - now) < Math.abs(utc(best) - now)) best = iso
  }
  return best
}

/** "January 2027", "January and February 2027", "December 2026 and January 2027" */
export function periodName(dates: string[]): string {
  const keys = [...new Set(dates.map((d) => d.slice(0, 7)))].sort()
  if (!keys.length) return 'No dates'
  const label = (k: string) => monthName(Number(k.slice(5)))
  const first = keys[0], last = keys[keys.length - 1]
  if (first === last) return `${label(first)} ${first.slice(0, 4)}`
  const joiner = keys.length === 2 ? ' and ' : ' to '
  return first.slice(0, 4) === last.slice(0, 4)
    ? `${label(first)}${joiner}${label(last)} ${last.slice(0, 4)}`
    : `${label(first)} ${first.slice(0, 4)}${joiner}${label(last)} ${last.slice(0, 4)}`
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

/** The period as printed: "Janeiro de 2027", "Janeiro e fevereiro de 2027" */
export function printedPeriod(dates: string[]): string {
  const keys = [...new Set(dates.map((d) => d.slice(0, 7)))].sort()
  if (!keys.length) return ''
  const month = (k: string) => PRINTED.months[Number(k.slice(5)) - 1]
  const first = keys[0], last = keys[keys.length - 1]
  const end = `${month(last)} ${PRINTED.of} ${last.slice(0, 4)}`
  if (first === last) return capital(end)
  const start = first.slice(0, 4) === last.slice(0, 4) ? month(first) : `${month(first)} ${PRINTED.of} ${first.slice(0, 4)}`
  return `${capital(start)} ${keys.length === 2 ? PRINTED.and : PRINTED.to} ${end}`
}
export const printedDate = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`
export const printedWeekday = (iso: string) => PRINTED.weekdays[weekdayIndex(iso)]
