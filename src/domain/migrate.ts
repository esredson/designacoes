import { ASSIGNMENTS } from './definitions'
import type { Day, Problem, Schedule } from './types'

type SavedDay = Omit<Day, 'assigned'> & { assigned?: Record<string, string | null | (string | null)[]> }

/** Version 1.0 kept one person per assignment, with "microphone1" and "microphone2" apart. */
function migrateDay(day: SavedDay): Day {
  const saved = day.assigned ?? {}
  const assigned: Day['assigned'] = {}
  for (const { id, legacyIds } of ASSIGNMENTS) {
    const current = saved[id]
    if (Array.isArray(current)) assigned[id] = current
    else {
      const old = [id, ...legacyIds].filter((key) => key in saved).map((key) => saved[key] as string | null)
      if (old.length) assigned[id] = old
    }
  }
  return { ...day, assigned }
}

export const migrateSchedules = (saved: unknown): Schedule[] =>
  (Array.isArray(saved) ? saved as Schedule[] : []).map((s) => ({
    ...s,
    days: s.days.map((d) => migrateDay(d as SavedDay)),
    // They used to be stored as English sentences.
    problems: (s.problems as (Problem | string)[]).filter((p): p is Problem => typeof p === 'object'),
  }))
