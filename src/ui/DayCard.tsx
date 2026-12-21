import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { dayNumber, parseIso } from '../domain/dates'
import type { Day } from '../domain/types'
import { DateSheet, type DateChoice } from './DateSheet'
import { Icon } from './icons'
import { SelectRow } from './kit'
import { useText } from './store'

/** One date: it can be changed or marked as having no meeting, and its roles go under it. */
export function DayCard({ day, taken, moved, onDate, onRemove, children }: {
  day: Day; taken: string[]; moved: boolean; onDate: (choice: DateChoice) => void; onRemove: () => void; children: ComponentChildren
}) {
  const t = useText()
  const [picking, setPicking] = useState(false)
  const { y, m } = parseIso(day.date)
  return (
    <li class={`day ${day.noMeeting ? 'is-off' : day.meeting} ${moved ? 'is-moved' : ''}`} id={`day-${day.id}`}>
      <button class="day-head" onClick={() => setPicking(true)} aria-label={t.change(t.date, t.shortDate(day.date))}>
        <span class="day-number">{dayNumber(day.date)}</span>
        <span class="day-text"><strong>{t.weekday(day.date)}</strong><span>{t.monthYear(y, m)}, {day.noMeeting ? t.noMeeting.toLowerCase() : t[day.meeting]}</span></span>
        <Icon name="calendar" />
      </button>
      <div class="day-rows">
        {day.noMeeting ? <SelectRow label={t.reason} value={day.noMeeting.reason || null} empty={t.noMeeting} onClick={() => setPicking(true)} /> : children}
      </div>
      {picking && (
        <DateSheet title={t.changeDate} value={{ date: day.date, noMeeting: day.noMeeting }} taken={taken} onClose={() => setPicking(false)}
          onSave={(choice) => { setPicking(false); onDate(choice) }} onRemove={() => { setPicking(false); onRemove() }} />
      )}
    </li>
  )
}
