import type { ComponentChildren } from 'preact'
import { ASSIGNMENTS } from '../domain/definitions'
import { weekdayIndex } from '../domain/dates'
import type { Slot } from '../domain/slots'
import type { Day } from '../domain/types'
import { Icon } from './icons'
import { useText } from './store'

/** Names are never split, so long ones are set smaller. */
export const nameSize = (name: string) => (Math.max(...name.split(' ').map((w) => w.length)) > 8 ? 'is-long' : '')

/**
 * Dates down, places across, with one heading over all the places of a role. The generator
 * fills it in and the review edits it, so it is the same table from one stage to the next.
 */
export function ScheduleTable({ days, slots, onDate, cell }: {
  days: Day[]; slots: Slot[]; onDate?: (day: Day) => void; cell: (day: Day, slot: Slot, column: number) => ComponentChildren
}) {
  const t = useText()
  return (
    <div class="table-scroll">
      <table class={`schedule ${slots.length > 4 ? 'is-dense' : ''}`} style={{ minWidth: `${56 + slots.length * 58}px` }}>
        <thead>
          <tr>
            <td />
            {ASSIGNMENTS.map((a) => {
              const span = slots.filter((s) => s.role === a.id).length
              return span ? <th key={a.id} scope="colgroup" colSpan={span}><span><Icon name={a.icon} size={18} /><em>{a.name.split('/').flatMap((part, i) => (i ? ['/', <wbr key={i} />, part] : [part]))}</em></span></th> : null
            })}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => {
            const date = <><b>{t.dayMonth(day.date)}</b><span>{t.weekdays[weekdayIndex(day.date)]}</span></>
            return (
              <tr key={day.id} class={day.noMeeting ? 'is-off' : day.meeting}>
                <th scope="row">
                  {onDate ? <button class="table-date" aria-label={t.change(t.date, t.shortDate(day.date))} onClick={() => onDate(day)}>{date}</button> : <span class="table-date">{date}</span>}
                </th>
                {day.noMeeting
                  ? <td class="table-off" colSpan={slots.length}>{day.noMeeting.reason || t.noMeeting}</td>
                  : slots.map((slot, i) => <td key={slot.role + slot.index}>{cell(day, slot, i)}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
