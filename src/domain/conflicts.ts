import { ASSIGNMENTS, AVOIDABLE, PROHIBITED } from './definitions'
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
  assignment: AssignmentId
  personId: string | null
  /** null when the issue is that nobody is assigned */
  overlap: Overlap | null
}

/** Everything about the generated assignments that the user should know, in reading order. */
export function findIssues(days: Day[]): DayIssue[] {
  const issues: DayIssue[] = []
  for (const day of days) {
    for (const { id } of ASSIGNMENTS) {
      const personId = day.assigned[id] ?? null
      if (!personId) { issues.push({ day, assignment: id, personId: null, overlap: null }); continue }
      const overlap = overlapFor(day, personId, id)
      if (overlap) issues.push({ day, assignment: id, personId, overlap })
    }
  }
  return issues
}
