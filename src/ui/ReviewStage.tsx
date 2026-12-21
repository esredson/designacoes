import { useState } from 'preact/hooks'
import { findIssues, overlapFor, type DayIssue } from '../domain/conflicts'
import { ASSIGNMENTS, assignmentRole, predefinedRole } from '../domain/definitions'
import { shortDate } from '../domain/dates'
import type { AssignmentId, Day, PredefinedId, Schedule } from '../domain/types'
import { DayCard } from './DayCard'
import type { DayActions } from './Flow'
import { Notice, OptionList, SelectRow, Sheet, type Option } from './kit'
import { useStore } from './store'

const roleNames = (ids: PredefinedId[]) => ids.map((r) => predefinedRole(r).name).join(', ')

export function ReviewStage({ schedule, actions }: { schedule: Schedule; actions: DayActions }) {
  const { config } = useStore()
  const [picking, setPicking] = useState<{ day: Day; assignment: AssignmentId } | null>(null)
  const nameOf = (id: string) => config.people.find((p) => p.id === id)?.name ?? schedule.names[id] ?? 'Removed person'
  const issues = findIssues(schedule.days)
  const avoidable = issues.filter((i) => i.overlap?.level === 'avoidable')
  const prohibited = issues.filter((i) => i.overlap?.level === 'prohibited')
  const open = issues.filter((i) => !i.personId)

  const options = (day: Day, assignment: AssignmentId): Option[] => {
    const current = day.assigned[assignment] ?? null
    const rows = config.people.map((p) => {
      const count = schedule.days.reduce((n, d) => n + ASSIGNMENTS.filter((a) => d.assigned[a.id] === p.id).length, 0)
      const overlap = overlapFor(day, p.id, assignment)
      const elsewhere = ASSIGNMENTS.find((a) => a.id !== assignment && day.assigned[a.id] === p.id)
      const base = { id: p.id, name: p.name, selected: p.id === current, trailing: `${count}×` }
      if (!p.assignments.includes(assignment)) return { rank: 4, count, option: { ...base, tone: 'quiet' as const, note: `Not set up for ${assignmentRole(assignment).name}` } }
      if (overlap?.level === 'prohibited') return { rank: 3, count, option: { ...base, tone: 'red' as const, note: `Has ${roleNames(overlap.roles)}` } }
      if (overlap) return { rank: 2, count, option: { ...base, tone: 'amber' as const, note: `Also has ${roleNames(overlap.roles)}` } }
      if (elsewhere) return { rank: 1, count, option: { ...base, note: `Trades places with ${elsewhere.name}` } }
      return { rank: 0, count, option: base }
    })
    return [
      ...rows.sort((a, b) => a.rank - b.rank || a.count - b.count || a.option.name.localeCompare(b.option.name)).map((r) => r.option),
      { id: '', name: 'Nobody', tone: 'quiet', selected: !current },
    ]
  }

  const choose = (personId: string | null) => {
    const { day, assignment } = picking!
    actions.change(day.id, (d) => {
      const assigned = { ...d.assigned }
      const elsewhere = personId && ASSIGNMENTS.find((a) => a.id !== assignment && assigned[a.id] === personId)
      if (elsewhere) assigned[elsewhere.id] = assigned[assignment] ?? null
      assigned[assignment] = personId
      return { ...d, assigned }
    })
    setPicking(null)
  }

  const where = (i: DayIssue) => `${shortDate(i.day.date)}, ${assignmentRole(i.assignment).name}`
  return (
    <>
      {open.length > 0 && (
        <Notice tone="red" title={open.length === 1 ? 'One assignment is still open' : `${open.length} assignments are still open`}>
          <p>Nobody was available without a prohibited overlap.</p>
          <ul>{open.map((i) => <li key={where(i)}>{where(i)}</li>)}</ul>
        </Notice>
      )}
      {prohibited.length > 0 && (
        <Notice tone="red" title="Prohibited overlap">
          <ul>{prohibited.map((i) => <li key={where(i)}><strong>{nameOf(i.personId!)}</strong> has {roleNames(i.overlap!.roles)} on {where(i)}</li>)}</ul>
        </Notice>
      )}
      {avoidable.length > 0 && (
        <Notice tone="amber" title={avoidable.length === 1 ? 'One person has two roles on the same day' : `${avoidable.length} people have two roles on the same day`}>
          <p>Marked with an asterisk here and in the PDF.</p>
          <ul>{avoidable.map((i) => <li key={where(i)}><strong>{nameOf(i.personId!)}</strong> also has {roleNames(i.overlap!.roles)} on {where(i)}</li>)}</ul>
        </Notice>
      )}
      <p class="lead">Tap a date or a name to change it.</p>
      <ul class="days">
        {schedule.days.map((day) => (
          <DayCard key={day.id} day={day} taken={actions.taken} moved={actions.moved === day.id} onDate={(iso) => actions.setDate(day.id, iso)} onRemove={() => actions.remove(day.id)}>
            {ASSIGNMENTS.map((a) => {
              const personId = day.assigned[a.id] ?? null
              const overlap = personId ? overlapFor(day, personId, a.id) : null
              return (
                <SelectRow key={a.id} icon={a.icon} label={a.name} value={personId && nameOf(personId) + (overlap ? ' *' : '')} empty="Nobody"
                  note={overlap ? `Also ${roleNames(overlap.roles)}` : undefined} tone={!personId || overlap?.level === 'prohibited' ? 'red' : overlap ? 'amber' : 'plain'}
                  onClick={() => setPicking({ day, assignment: a.id })} />
              )
            })}
          </DayCard>
        ))}
      </ul>
      {picking && (
        <Sheet title={assignmentRole(picking.assignment).name} note={`${shortDate(picking.day.date)}. The number is how many assignments each person has in this schedule.`} onClose={() => setPicking(null)}>
          <OptionList options={options(picking.day, picking.assignment)} onPick={(id) => choose(id || null)} />
        </Sheet>
      )}
    </>
  )
}
