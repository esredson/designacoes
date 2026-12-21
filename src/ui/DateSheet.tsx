import { useState } from 'preact/hooks'
import { monthName, parseIso, shortDate, toIso, todayIso, weekdayIndex } from '../domain/dates'
import { Icon } from './icons'
import { Sheet } from './kit'

export function DateSheet({ title, value, taken, onPick, onClose, onRemove }: {
  title: string; value: string | null; taken: string[]; onPick: (iso: string) => void; onClose: () => void; onRemove?: () => void
}) {
  const start = parseIso(value ?? taken[taken.length - 1] ?? todayIso())
  const [{ y, m }, setMonth] = useState({ y: start.y, m: start.m })
  const move = (by: number) => {
    const index = y * 12 + (m - 1) + by
    setMonth({ y: Math.floor(index / 12), m: (index % 12) + 1 })
  }
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const offset = weekdayIndex(toIso(y, m, 1))
  return (
    <Sheet title={title} note={value ? shortDate(value) : undefined} onClose={onClose}>
      <div class="calendar-head">
        <button class="icon-button" aria-label="Previous month" onClick={() => move(-1)}><Icon name="back" /></button>
        <strong aria-live="polite">{monthName(m)} {y}</strong>
        <button class="icon-button" aria-label="Next month" onClick={() => move(1)}><Icon name="chevron" /></button>
      </div>
      <div class="calendar">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span class="calendar-weekday" key={d}>{d}</span>)}
        {Array.from({ length }, (_, i) => {
          const iso = toIso(y, m, i + 1)
          const current = iso === value
          return (
            <button key={iso} class="calendar-day" style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-label={shortDate(iso)} aria-pressed={current} disabled={!current && taken.includes(iso)} onClick={() => onPick(iso)}>{i + 1}</button>
          )
        })}
      </div>
      {onRemove && <button class="button is-danger" onClick={onRemove}><Icon name="trash" />Remove this date</button>}
    </Sheet>
  )
}
