import { useState } from 'preact/hooks'
import { findIssues, overlapFor, type DayIssue } from '../domain/conflicts'
import { assignmentRole, predefinedRole } from '../domain/definitions'
import { scheduleNames } from '../domain/names'
import { countsOf, meetingsOf, personIn, putIn, slotsFor, type Slot } from '../domain/slots'
import type { Day, PredefinedId, Schedule } from '../domain/types'
import { DateSheet } from './DateSheet'
import type { DayActions } from './Flow'
import { Notice, OptionList, Sheet, type Option } from './kit'
import { nameSize, ScheduleTable } from './ScheduleTable'
import { useStore, useText } from './store'

const roleNames = (ids: PredefinedId[]) => ids.map((r) => predefinedRole(r).name).join(', ')
const roleName = (slot: Slot) => assignmentRole(slot.role).name

export function ReviewStage({ schedule, actions }: { schedule: Schedule; actions: DayActions }) {
  const { config } = useStore()
  const t = useText()
  const [picking, setPicking] = useState<{ day: Day; slot: Slot } | null>(null)
  const [dating, setDating] = useState<Day | null>(null)
  const slots = slotsFor(countsOf(schedule.days, config.needed))
  const short = { ...schedule.names, ...scheduleNames(config.people) }
  const personOf = (id: string) => config.people.find((p) => p.id === id)
  const nameOf = (id: string) => personOf(id)?.name ?? schedule.names[id] ?? t.removedPerson
  const issues = findIssues(schedule.days, slots)
  const avoidable = issues.filter((i) => i.overlap?.level === 'avoidable')
  const prohibited = issues.filter((i) => i.overlap?.level === 'prohibited')
  const open = issues.filter((i) => !i.personId)

  /** Whoever is in `slot` moves to `other` if they can; otherwise that place opens up. */
  const canTrade = (day: Day, slot: Slot, other: Slot) => {
    const current = personIn(day, slot)
    return !current || Boolean(personOf(current)?.assignments.includes(other.role) && overlapFor(day, current, other.role)?.level !== 'prohibited')
  }

  const options = (day: Day, slot: Slot): Option[] => {
    const current = personIn(day, slot)
    const rows = config.people.flatMap((p) => {
      const count = meetingsOf(schedule.days).reduce((n, d) => n + slots.filter((s) => personIn(d, s) === p.id).length, 0)
      const overlap = overlapFor(day, p.id, slot.role)
      const elsewhere = p.id === current ? undefined : slots.find((s) => personIn(day, s) === p.id)
      // Already in the other place of this same role: nothing to choose.
      if (elsewhere?.role === slot.role) return []
      const base = { id: p.id, name: p.name, selected: p.id === current, trailing: `${count}×` }
      const row = (rank: number, option: Option) => [{ rank, count, option }]
      if (!p.assignments.includes(slot.role)) return row(4, { ...base, tone: 'quiet', note: t.notSetUp(roleName(slot)) })
      if (overlap?.level === 'prohibited') return row(3, { ...base, tone: 'red', note: t.has(roleNames(overlap.roles)) })
      const trade = elsewhere && (canTrade(day, slot, elsewhere) ? t.trades(roleName(elsewhere)) : t.leavesOpen(roleName(elsewhere)))
      if (overlap) return row(2, { ...base, tone: 'amber', note: [t.alsoHas(roleNames(overlap.roles)), trade].filter(Boolean).join('. ') })
      return row(trade ? 1 : 0, { ...base, note: trade })
    })
    return [
      ...rows.sort((a, b) => a.rank - b.rank || a.count - b.count || a.option.name.localeCompare(b.option.name)).map((r) => r.option),
      { id: '', name: t.nobody, tone: 'quiet', selected: !current },
    ]
  }

  const choose = (personId: string | null) => {
    const { day, slot } = picking!
    actions.change(day.id, (d) => {
      const current = personIn(d, slot)
      const elsewhere = personId && personId !== current ? slots.find((s) => personIn(d, s) === personId) : undefined
      const freed = elsewhere ? putIn(d, slots, elsewhere, canTrade(d, slot, elsewhere) ? current : null) : d
      return putIn(freed, slots, slot, personId)
    })
    setPicking(null)
  }

  const where = (i: DayIssue) => `${t.shortDate(i.day.date)}, ${roleName(i.slot)}`
  const key = (i: DayIssue) => i.day.id + i.slot.role + i.slot.index
  return (
    <>
      {open.length > 0 && (
        <Notice tone="red" title={t.openTitle(open.length)}>
          <p>{t.openText}</p>
          {/* The table shows them all; a long list would only push it away. */}
          {open.length <= 6 && <ul>{open.map((i) => <li key={key(i)}>{where(i)}</li>)}</ul>}
        </Notice>
      )}
      {prohibited.length > 0 && (
        <Notice tone="red" title={t.prohibitedTitle}>
          <ul>{prohibited.map((i) => <li key={key(i)}><strong>{nameOf(i.personId!)}</strong> {t.hasRole(roleNames(i.overlap!.roles), where(i))}</li>)}</ul>
        </Notice>
      )}
      <p class="lead">{t.reviewLead}</p>
      <ScheduleTable days={schedule.days} slots={slots} onDate={setDating} cell={(day, slot) => {
        const id = personIn(day, slot)
        const overlap = id ? overlapFor(day, id, slot.role) : null
        const tone = !id || overlap?.level === 'prohibited' ? 'is-red' : overlap ? 'is-amber' : ''
        const name = id ? short[id] ?? t.removedPerson : null
        return (
          <button class={`table-cell ${tone} ${nameSize(name ?? '')}`} aria-label={t.change(`${t.shortDate(day.date)}, ${roleName(slot)}`, id ? nameOf(id) : t.nobody)} onClick={() => setPicking({ day, slot })}>
            {name ? `${name}${overlap ? '\u2009*' : ''}` : '?'}
          </button>
        )
      }} />
      {avoidable.length > 0 && (
        <Notice tone="amber" title={t.avoidableTitle}>
          <p>{t.avoidableText}</p>
          <ul>{avoidable.map((i) => <li key={key(i)}><strong>{nameOf(i.personId!)}</strong> {t.alsoHasRole(roleNames(i.overlap!.roles), where(i))}</li>)}</ul>
        </Notice>
      )}
      {picking && (
        <Sheet title={roleName(picking.slot)} note={t.countNote(t.shortDate(picking.day.date))} onClose={() => setPicking(null)}>
          <OptionList options={options(picking.day, picking.slot)} onPick={(id) => choose(id || null)} />
        </Sheet>
      )}
      {dating && (
        <DateSheet title={t.changeDate} value={{ date: dating.date, noMeeting: dating.noMeeting }} taken={actions.taken} onClose={() => setDating(null)}
          onSave={(choice) => { actions.setDate(dating.id, choice); setDating(null) }} onRemove={() => { actions.remove(dating.id); setDating(null) }} />
      )}
    </>
  )
}
