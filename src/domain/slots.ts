import { ASSIGNMENTS } from './definitions'
import type { AssignmentId, Day } from './types'

/** One place to fill at a meeting: the second Volante is { role: 'microphone', index: 1 }. */
export interface Slot { role: AssignmentId; index: number }
export type Counts = Record<AssignmentId, number>

export const defaultCounts = () =>
  Object.fromEntries(ASSIGNMENTS.map((a) => [a.id, a.defaultPeople])) as Counts

export const slotsFor = (counts: Counts): Slot[] =>
  ASSIGNMENTS.flatMap((a) => Array.from({ length: counts[a.id] }, (_, index) => ({ role: a.id, index })))

export const meetingsOf = (days: Day[]) => days.filter((d) => !d.noMeeting)

/** A schedule keeps the number of places it was generated with, whatever the configuration says later. */
export function countsOf(days: Day[], fallback: Counts): Counts {
  return Object.fromEntries(ASSIGNMENTS.map(({ id }) =>
    [id, Math.max(0, ...meetingsOf(days).map((d) => d.assigned[id]?.length ?? 0)) || fallback[id]])) as Counts
}

export const personIn = (day: Day, slot: Slot): string | null => day.assigned[slot.role]?.[slot.index] ?? null

export function putIn(day: Day, slots: Slot[], slot: Slot, personId: string | null): Day {
  const list = slots.filter((s) => s.role === slot.role).map((s) => (s.index === slot.index ? personId : personIn(day, s)))
  return { ...day, assigned: { ...day.assigned, [slot.role]: list } }
}
