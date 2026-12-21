import { ASSIGNMENTS, BALANCING } from './definitions'
import { overlapFor } from './conflicts'
import { cheapestCover } from './cover'
import { totalScore, type Candidate, type Grid } from './score'
import { meetingsOf, slotsFor, type Counts } from './slots'
import type { Day, Person } from './types'

export interface GenerationProgress {
  phase: 'availability' | 'balancing' | 'done'
  run: number
  runs: number
  /** Best arrangement so far: person ids by meeting and place. */
  best: (string | null)[][]
}

export interface GenerateOptions {
  random?: () => number
  runs?: number
  onProgress?: (progress: GenerationProgress) => void | Promise<void>
}

const EMPTY = 1000
const BLOCKED = -1

/**
 * Fills in the assignments of every day.
 *
 * Nobody gets two assignments on one day, and prohibited overlaps never happen. Avoidable
 * overlaps are used only on days where the assignments cannot be covered without them: the
 * lowest possible number per day is worked out first, and balancing never goes above it.
 */
export async function generate(allDays: Day[], people: Person[], needed: Counts, options: GenerateOptions = {}): Promise<Day[]> {
  const days = meetingsOf(allDays)
  const random = options.random ?? Math.random
  const runs = options.runs ?? BALANCING.runs
  const slots = slotsFor(needed)
  const roleIds = ASSIGNMENTS.map((a) => a.id)
  const roles = slots.map((s) => roleIds.indexOf(s.role))
  const pick = (n: number) => Math.floor(random() * n)

  const eligible = slots.map((s) => people.flatMap((p, i) => (p.assignments.includes(s.role) ? [i] : [])))
  const candidates: Candidate[] = people.map((p) => ({
    frequency: p.frequency,
    assignments: p.assignments.map((a) => roleIds.indexOf(a)),
  }))

  // cost[day][place][person]: 0 free, 1 avoidable overlap, BLOCKED otherwise
  const cost = days.map((day) => slots.map((slot, s) => people.map((p, i) => {
    if (!eligible[s].includes(i)) return BLOCKED
    const overlap = overlapFor(day, p.id, slot.role)
    return !overlap ? 0 : overlap.level === 'avoidable' ? 1 : BLOCKED
  })))

  /** The best way to cover one day, with ties broken at random. */
  const solveDay = (d: number) => cheapestCover(cost[d].map((row) => row.map((c) => (c === BLOCKED ? Infinity : c))), EMPTY, random)

  const toIds = (grid: Grid) => grid.map((row) => [...row].map((p) => (p < 0 ? null : people[p].id)))

  const neighbour = (grid: Grid): Grid => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const d = pick(grid.length), s = pick(slots.length)
      if (!eligible[s].length) continue
      const current = grid[d][s]
      const incoming = eligible[s][pick(eligible[s].length)]
      if (current === incoming || current < 0 || cost[d][s][incoming] === BLOCKED) continue

      const other = grid[d].indexOf(incoming)
      // Two people in the same role trading places changes nothing.
      if (other >= 0 && roles[other] === roles[s]) continue
      let change = cost[d][s][incoming] - cost[d][s][current]
      if (other >= 0) {
        if (cost[d][other][current] === BLOCKED) continue
        change += cost[d][other][current] - cost[d][other][incoming]
      }
      if (change > 0) continue
      const next = grid.slice()
      next[d] = grid[d].slice()
      next[d][s] = incoming
      if (other >= 0) next[d][other] = current
      return next
    }
    return grid
  }

  const progress = (p: GenerationProgress) => options.onProgress?.(p)

  let best: Grid = days.map((_, d) => solveDay(d))
  let bestScore = totalScore(best, candidates, roles)
  await progress({ phase: 'availability', run: 0, runs, best: toIds(best) })

  for (let run = 1; run <= runs && days.length; run++) {
    let current: Grid = days.map((_, d) => solveDay(d))
    let score = totalScore(current, candidates, roles)
    let temperature = BALANCING.initialTemperature
    if (score < bestScore) { best = current; bestScore = score }
    for (let step = 0; step < BALANCING.stepsPerRun && temperature >= BALANCING.minimumTemperature; step++) {
      const next = neighbour(current)
      const nextScore = totalScore(next, candidates, roles)
      const delta = nextScore - score
      if (delta < 0 || random() < Math.exp(-delta / temperature)) {
        current = next
        score = nextScore
        if (score < bestScore) { best = current; bestScore = score }
      }
      temperature *= BALANCING.cooling
    }
    await progress({ phase: 'balancing', run, runs, best: toIds(best) })
  }

  const ids = toIds(best)
  await progress({ phase: 'done', run: runs, runs, best: ids })
  return allDays.map((day) => {
    const d = days.indexOf(day)
    if (d < 0) return { ...day, assigned: {} }
    const assigned: Day['assigned'] = {}
    slots.forEach((slot, s) => { (assigned[slot.role] ??= []).push(ids[d][s]) })
    // Open places go last within a role.
    for (const list of Object.values(assigned)) list.sort((a, b) => Number(a === null) - Number(b === null))
    return { ...day, assigned }
  })
}
