import { ASSIGNMENTS, BALANCING } from './definitions'
import { overlapFor } from './conflicts'
import { totalScore, type Candidate, type Grid } from './score'
import type { AssignmentId, Day, Person } from './types'

export interface GenerationProgress {
  phase: 'availability' | 'balancing' | 'done'
  run: number
  runs: number
  /** Best arrangement so far: person ids by day and assignment. */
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
export async function generate(days: Day[], people: Person[], options: GenerateOptions = {}): Promise<Day[]> {
  const random = options.random ?? Math.random
  const runs = options.runs ?? BALANCING.runs
  const slots = ASSIGNMENTS.map((a) => a.id)
  const pick = (n: number) => Math.floor(random() * n)

  const eligible = slots.map((a) => people.flatMap((p, i) => (p.assignments.includes(a) ? [i] : [])))
  const candidates: Candidate[] = people.map((p) => ({
    frequency: p.frequency,
    assignments: p.assignments.map((a) => slots.indexOf(a)),
  }))

  // cost[day][assignment][person]: 0 free, 1 avoidable overlap, BLOCKED otherwise
  const cost = days.map((day) => slots.map((a, s) => people.map((p, i) => {
    if (!eligible[s].includes(i)) return BLOCKED
    const overlap = overlapFor(day, p.id, a)
    return !overlap ? 0 : overlap.level === 'avoidable' ? 1 : BLOCKED
  })))

  /** Cheapest way to cover one day, found exhaustively, with ties broken at random. */
  const solveDay = (d: number): { row: Int16Array; cost: number } => {
    const order = slots.map((_, s) => s)
      .map((s) => ({ s, options: eligible[s].filter((p) => cost[d][s][p] !== BLOCKED).map((p) => ({ p, c: cost[d][s][p], r: random() })).sort((a, b) => a.c - b.c || a.r - b.r) }))
      .sort((a, b) => a.options.length - b.options.length)
    const row = new Int16Array(slots.length).fill(-1)
    let best = row.slice(), bestCost = Infinity
    const visit = (i: number, spent: number) => {
      if (spent >= bestCost) return
      if (i === order.length) { best = row.slice(); bestCost = spent; return }
      const { s, options } = order[i]
      for (const { p, c } of options) {
        if (row.includes(p)) continue
        row[s] = p
        visit(i + 1, spent + c)
        row[s] = -1
      }
      visit(i + 1, spent + EMPTY)
    }
    visit(0, 0)
    return { row: best, cost: bestCost }
  }

  const toIds = (grid: Grid) => grid.map((row) => [...row].map((p) => (p < 0 ? null : people[p].id)))

  const neighbour = (grid: Grid): Grid => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const d = pick(grid.length), s = pick(slots.length)
      if (!eligible[s].length) continue
      const current = grid[d][s]
      const incoming = eligible[s][pick(eligible[s].length)]
      if (current === incoming || current < 0 || cost[d][s][incoming] === BLOCKED) continue

      const other = grid[d].indexOf(incoming)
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

  let best: Grid = days.map((_, d) => solveDay(d).row)
  let bestScore = totalScore(best, candidates)
  await progress({ phase: 'availability', run: 0, runs, best: toIds(best) })

  for (let run = 1; run <= runs && days.length; run++) {
    let current: Grid = days.map((_, d) => solveDay(d).row)
    let score = totalScore(current, candidates)
    let temperature = BALANCING.initialTemperature
    if (score < bestScore) { best = current; bestScore = score }
    for (let step = 0; step < BALANCING.stepsPerRun && temperature >= BALANCING.minimumTemperature; step++) {
      const next = neighbour(current)
      const nextScore = totalScore(next, candidates)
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
  return days.map((day, d) => ({
    ...day,
    assigned: Object.fromEntries(slots.map((a, s) => [a, ids[d][s]])) as Record<AssignmentId, string | null>,
  }))
}
