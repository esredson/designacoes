import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { dayNumber, monthName, parseIso, weekdayName } from '../domain/dates'
import type { Day } from '../domain/types'
import { DateSheet } from './DateSheet'
import { Icon } from './icons'

/** One meeting: a date that can be changed, and the rows under it. */
export function DayCard({ day, taken, moved, onDate, onRemove, children }: {
  day: Day; taken: string[]; moved: boolean; onDate: (iso: string) => void; onRemove: () => void; children: ComponentChildren
}) {
  const [picking, setPicking] = useState(false)
  return (
    <li class={`day ${day.meeting} ${moved ? 'is-moved' : ''}`} id={`day-${day.id}`}>
      <button class="day-head" onClick={() => setPicking(true)} aria-label={`${weekdayName(day.date)}, ${monthName(parseIso(day.date).m)} ${dayNumber(day.date)}. Change the date`}>
        <span class="day-number">{dayNumber(day.date)}</span>
        <span class="day-text"><strong>{weekdayName(day.date)}</strong><span>{monthName(parseIso(day.date).m)} {parseIso(day.date).y}, {day.meeting}</span></span>
        <Icon name="calendar" />
      </button>
      <div class="day-rows">{children}</div>
      {picking && (
        <DateSheet title="Change the date" value={day.date} taken={taken} onClose={() => setPicking(false)}
          onPick={(iso) => { setPicking(false); if (iso !== day.date) onDate(iso) }} onRemove={() => { setPicking(false); onRemove() }} />
      )}
    </li>
  )
}
