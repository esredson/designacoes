import { BALANCING } from './definitions'

/** meetings × places to fill; each cell is an index into the people, or -1 when empty. */
export type Grid = Int16Array[]

/** `assignments` are indexes into the roles. */
export interface Candidate { frequency: number; assignments: number[] }

const variance = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length
}
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)

/** Penalises assignments on close dates: the sum of 1/gap, averaged over everyone. */
export function spacingScore(grid: Grid, people: Candidate[]): number {
  const last = new Int16Array(people.length).fill(-1)
  let total = 0
  for (let row = 0; row < grid.length; row++) {
    for (const p of grid[row]) {
      if (p < 0) continue
      if (last[p] >= 0) total += 1 / (row - last[p])
      last[p] = row
    }
  }
  return people.length ? total / people.length : 0
}

/**
 * Penalises doing one kind of assignment far more than the others the person can do.
 * `roles` tells which role each column is. A role with two places a day comes up twice as
 * often, so counts are taken per place.
 */
export function varietyScore(grid: Grid, people: Candidate[], roles: number[]): number {
  const places = new Map<number, number>()
  for (const r of roles) places.set(r, (places.get(r) ?? 0) + 1)
  const counts = people.map((p) => new Map(p.assignments.filter((r) => places.has(r)).map((r) => [r, 0])))
  for (const row of grid) row.forEach((p, column) => {
    const role = roles[column]
    if (p >= 0 && counts[p].has(role)) counts[p].set(role, counts[p].get(role)! + 1 / places.get(role)!)
  })
  return average(counts.filter((c) => c.size).map((c) => variance([...c.values()])))
}

/** Penalises workloads that stray from each person's frequency. */
export function workloadScore(grid: Grid, people: Candidate[]): number {
  const counts = new Int16Array(people.length)
  for (const row of grid) for (const p of row) if (p >= 0) counts[p]++
  const weighted: number[] = []
  people.forEach((p, i) => { if (p.assignments.length && p.frequency > 0) weighted.push(counts[i] / p.frequency) })
  return weighted.length ? variance(weighted) : 0
}

export function totalScore(grid: Grid, people: Candidate[], roles: number[]): number {
  const w = BALANCING.scoreWeights
  return w.spacing * spacingScore(grid, people) + w.variety * varietyScore(grid, people, roles) + w.workload * workloadScore(grid, people)
}
