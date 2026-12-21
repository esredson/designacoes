import { AVOIDABLE, PROHIBITED } from './definitions'
import { meetingsOf, personIn, type Slot } from './slots'
import type { AssignmentId, Day, PredefinedId } from './types'

export type OverlapLevel = 'prohibited' | 'avoidable'
export interface Overlap { level: OverlapLevel; roles: PredefinedId[] }

/** What stands between a person and an assignment on a day, given their predefined roles. */
export function overlapFor(day: Day, personId: string, assignment: AssignmentId): Overlap | null {
  const roles = [...new Set(day.predefined.filter((e) => e.personId === personId).map((e) => e.role))]
  const prohibited = roles.filter((r) => PROHIBITED[r]?.includes(assignment))
  if (prohibited.length) return { level: 'prohibited', roles: prohibited }
  const avoidable = roles.filter((r) => AVOIDABLE[r]?.includes(assignment))
  return avoidable.length ? { level: 'avoidable', roles: avoidable } : null
}

export interface DayIssue {
  day: Day
  slot: Slot
  personId: string | null
  /** null when the issue is that nobody is assigned */
  overlap: Overlap | null
}

/** Everything about the generated assignments that the user should know, in reading order. */
export function findIssues(days: Day[], slots: Slot[]): DayIssue[] {
  const issues: DayIssue[] = []
  for (const day of meetingsOf(days)) {
    for (const slot of slots) {
      const personId = personIn(day, slot)
      if (!personId) { issues.push({ day, slot, personId: null, overlap: null }); continue }
      const overlap = overlapFor(day, personId, slot.role)
      if (overlap) issues.push({ day, slot, personId, overlap })
    }
  }
  return issues
}
