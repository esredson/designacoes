import { useState } from 'preact/hooks'
import { predefinedRole, rolesOfMeeting } from '../domain/definitions'
import { newId } from '../domain/ids'
import type { Day, PredefinedEntry, PredefinedId, Schedule } from '../domain/types'
import { DayCard } from './DayCard'
import { Icon } from './icons'
import { Notice, OptionList, SelectRow, Sheet } from './kit'
import type { DayActions } from './Flow'
import { useStore } from './store'

type Picking = { day: Day; entry: PredefinedEntry | null; role: PredefinedId }

export function CheckStage({ schedule, actions }: { schedule: Schedule; actions: DayActions }) {
  const { config } = useStore()
  const [picking, setPicking] = useState<Picking | null>(null)
  const [adding, setAdding] = useState<Day | null>(null)
  const nameOf = (id: string) => config.people.find((p) => p.id === id)?.name ?? schedule.names[id] ?? 'Removed person'
  const people = [...config.people].sort((a, b) => a.name.localeCompare(b.name))

  const setEntries = (day: Day, change: (entries: PredefinedEntry[]) => PredefinedEntry[]) =>
    actions.change(day.id, (d) => ({ ...d, predefined: change(d.predefined) }))
  const choose = ({ day, entry, role }: Picking, personId: string | null) => {
    setEntries(day, (entries) => {
      if (entry) return entries.map((e) => (e.id === entry.id ? { id: e.id, role, personId } : e))
      const order = rolesOfMeeting(day.meeting).map((r) => r.id)
      return [...entries, { id: newId(), role, personId }].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role))
    })
    setPicking(null)
  }

  return (
    <>
      {schedule.problems.length > 0 && (
        <Notice tone="amber" title="Take a closer look">{schedule.problems.map((p) => <p key={p}>{p}</p>)}</Notice>
      )}
      <p class="lead">{schedule.days.length ? 'These are the meetings and roles found in the files. Tap a date or a name to change it.' : 'No meetings yet. Add the dates by hand, or go back and attach other files.'}</p>
      <ul class="days">
        {schedule.days.map((day) => (
          <DayCard key={day.id} day={day} taken={actions.taken} moved={actions.moved === day.id} onDate={(iso) => actions.setDate(day.id, iso)} onRemove={() => actions.remove(day.id)}>
            {day.predefined.map((e) => (
              <SelectRow key={e.id} label={predefinedRole(e.role).name} value={e.personId && nameOf(e.personId)} empty={e.readAs ? 'Not in your people' : 'Nobody'}
                note={e.readAs && `Read as “${e.readAs}”`} tone={e.readAs && e.personId ? 'amber' : 'plain'} onClick={() => setPicking({ day, entry: e, role: e.role })} />
            ))}
            {day.unlisted.length > 0 && <p class="day-note">Also read, but not in your people: {day.unlisted.join(', ')}</p>}
            <button class="row row-add" onClick={() => setAdding(day)}><Icon name="plus" size={18} />Add a role</button>
          </DayCard>
        ))}
      </ul>

      {adding && (
        <Sheet title="Add a role" onClose={() => setAdding(null)}>
          <OptionList onPick={(id) => { setPicking({ day: adding, entry: null, role: id as PredefinedId }); setAdding(null) }}
            options={rolesOfMeeting(adding.meeting).filter((r) => r.multiple || !adding.predefined.some((e) => e.role === r.id))
              .map((r) => ({ id: r.id, name: r.name, note: r.id === 'unavailable' ? 'Keeps a person free of assignments that day' : undefined }))} />
        </Sheet>
      )}
      {picking && (
        <Sheet title={predefinedRole(picking.role).name} note={picking.entry?.readAs && `The file says “${picking.entry.readAs}”`} onClose={() => setPicking(null)}>
          <OptionList onPick={(id) => choose(picking, id || null)} options={[
            ...people.map((p) => ({ id: p.id, name: p.name, selected: picking.entry?.personId === p.id })),
            ...(picking.entry && !predefinedRole(picking.role).multiple ? [{ id: '', name: 'Nobody', tone: 'quiet' as const, selected: !picking.entry.personId && !picking.entry.readAs }] : []),
          ]} />
          {picking.entry && predefinedRole(picking.role).multiple && (
            <button class="button is-danger" onClick={() => { setEntries(picking.day, (es) => es.filter((e) => e.id !== picking.entry!.id)); setPicking(null) }}>
              <Icon name="trash" />Remove this role
            </button>
          )}
        </Sheet>
      )}
    </>
  )
}
