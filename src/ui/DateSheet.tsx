import { useState } from 'preact/hooks'
import { parseIso, toIso, todayIso, weekdayIndex } from '../domain/dates'
import type { Day } from '../domain/types'
import { Icon } from './icons'
import { Sheet, TextRow } from './kit'
import { useText } from './store'

export interface DateChoice { date: string; noMeeting: Day['noMeeting'] }

/** Picks a date, and says whether there is a meeting on it. Used to add dates and to change them. */
export function DateSheet({ title, value, taken, onSave, onClose, onRemove }: {
  title: string; value: DateChoice | null; taken: string[]; onSave: (choice: DateChoice) => void; onClose: () => void; onRemove?: () => void
}) {
  const t = useText()
  const start = parseIso(value?.date ?? taken[taken.length - 1] ?? todayIso())
  const [{ y, m }, setMonth] = useState({ y: start.y, m: start.m })
  const [date, setDate] = useState(value?.date ?? null)
  const [meeting, setMeeting] = useState(!value?.noMeeting)
  const [reason, setReason] = useState(value?.noMeeting?.reason ?? '')
  const move = (by: number) => {
    const index = y * 12 + (m - 1) + by
    setMonth({ y: Math.floor(index / 12), m: (index % 12) + 1 })
  }
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const offset = weekdayIndex(toIso(y, m, 1))
  return (
    <Sheet title={title} onClose={onClose}>
      <div class="calendar-head">
        <button class="icon-button" aria-label={t.previousMonth} onClick={() => move(-1)}><Icon name="back" /></button>
        <strong aria-live="polite">{t.monthYear(y, m)}</strong>
        <button class="icon-button" aria-label={t.nextMonth} onClick={() => move(1)}><Icon name="chevron" /></button>
      </div>
      <div class="calendar">
        {t.weekdays.map((d) => <span class="calendar-weekday" key={d}>{d}</span>)}
        {Array.from({ length }, (_, i) => {
          const iso = toIso(y, m, i + 1)
          return (
            <button key={iso} class="calendar-day" style={i === 0 ? { gridColumnStart: offset + 1 } : undefined} data-date={iso}
              aria-label={t.shortDate(iso)} aria-pressed={iso === date} disabled={iso !== value?.date && taken.includes(iso)} onClick={() => setDate(iso)}>{i + 1}</button>
          )
        })}
      </div>
      <div class="choice" role="radiogroup" aria-label={t.isThereMeeting}>
        <button role="radio" aria-checked={meeting} onClick={() => setMeeting(true)}>{t.meeting}</button>
        <button role="radio" aria-checked={!meeting} onClick={() => setMeeting(false)}>{t.noMeeting}</button>
      </div>
      {!meeting && (
        <div class="reason">
          <TextRow label={t.reason} value={reason} placeholder={t.reasonHint} onInput={setReason} />
          <p class="hint">{t.reasonNote}</p>
        </div>
      )}
      <button class="button is-primary" disabled={!date} onClick={() => onSave({ date: date!, noMeeting: meeting ? undefined : { reason: reason.trim() } })}>
        {value ? t.save : t.addDate}
      </button>
      {onRemove && <button class="button is-danger" onClick={onRemove}><Icon name="trash" />{t.removeDate}</button>}
    </Sheet>
  )
}
