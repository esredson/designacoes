import { describe, expect, it } from 'vitest'
import { findIssues, overlapFor } from '../src/domain/conflicts'
import { ASSIGNMENTS } from '../src/domain/definitions'
import { generate } from '../src/domain/generate'
import { spacingScore, varietyScore, workloadScore, type Grid } from '../src/domain/score'
import type { Day, PredefinedId } from '../src/domain/types'
import { people } from './people'

const grid = (rows: number[][]): Grid => rows.map((r) => Int16Array.from(r))
const pair = [{ frequency: 1, assignments: [0, 1] }, { frequency: 1, assignments: [0, 1] }]

describe('scores match the Python version', () => {
  it('spacing', () => {
    expect(spacingScore(grid([[0, 1], [0, -1], [1, -1]]), pair)).toBeCloseTo(0.75)
    expect(spacingScore(grid([[0, -1], [-1, -1], [-1, 1], [-1, -1], [0, -1]]), pair)).toBeCloseTo(0.125)
  })
  it('variety', () => {
    expect(varietyScore(grid([[0, 0], [0, 0], [1, -1], [1, -1], [1, -1], [1, -1]]), pair)).toBeCloseTo(2)
  })
  it('workload', () => {
    expect(workloadScore(grid([[0, -1], [0, -1], [1, -1]]), pair)).toBeCloseTo(0.25)
    expect(workloadScore(grid([[0, -1], [0, -1], [1, -1]]), [pair[0], { ...pair[1], frequency: 0.5 }])).toBeCloseTo(0)
  })
})

let n = 0
const day = (date: string, roles: [PredefinedId, string][]): Day => ({
  id: `d${n++}`, date, meeting: 'midweek', unlisted: [], assigned: {},
  predefined: roles.map(([role, personId]) => ({ id: `e${n++}`, role, personId })),
})
const few = people.filter((p) => ['daniel', 'marcos', 'fabio', 'caio', 'hugo'].includes(p.id))

describe('generate', () => {
  it('never doubles a person up or uses a prohibited overlap', async () => {
    const days = Array.from({ length: 9 }, (_, i) => day(`2027-01-${10 + i}`, [['midweekChairman', people[i % 7].id], ['bibleReading', people[(i + 2) % 7].id], ['fieldMinistry', people[(i + 4) % 7].id]]))
    for (const d of await generate(days, people, { runs: 3 })) {
      const ids = ASSIGNMENTS.map((a) => d.assigned[a.id])
      expect(new Set(ids).size).toBe(4)
      for (const a of ASSIGNMENTS) {
        const person = people.find((p) => p.id === d.assigned[a.id])!
        expect(person.assignments).toContain(a.id)
        expect(overlapFor(d, person.id, a.id)?.level).not.toBe('prohibited')
      }
    }
  })
  it('keeps clear of avoidable overlaps when there is someone else', async () => {
    const days = Array.from({ length: 8 }, (_, i) => day(`2027-01-${10 + i}`, [['fieldMinistry', people[i % 7].id], ['finalPrayer', people[(i + 1) % 7].id]]))
    expect(findIssues(await generate(days, people, { runs: 3 }))).toEqual([])
  })
  it('uses exactly as many avoidable overlaps as a day needs, and reports them', async () => {
    // Five people, two in field ministry: three are free for four assignments.
    const days = [day('2027-01-06', [['fieldMinistry', 'daniel'], ['fieldMinistry', 'marcos']])]
    const issues = findIssues(await generate(days, few, { runs: 3 }))
    expect(issues).toHaveLength(1)
    expect(issues[0].overlap).toEqual({ level: 'avoidable', roles: ['fieldMinistry'] })
  })
  it('lets the final prayer go with a microphone without calling it an overlap', () => {
    const d = day('2027-01-06', [['finalPrayer', 'daniel']])
    expect(overlapFor(d, 'daniel', 'microphone1')).toBeNull()
    expect(overlapFor(d, 'daniel', 'attendant')?.level).toBe('avoidable')
  })
  it('leaves an assignment open instead of failing', async () => {
    const days = [day('2027-01-06', [['midweekChairman', 'daniel'], ['treasures', 'marcos']])]
    const result = await generate(days, few, { runs: 2 })
    expect(findIssues(result).filter((i) => !i.personId)).toHaveLength(1)
  })
  it('gives less to people with a lower frequency', async () => {
    const days = Array.from({ length: 9 }, (_, i) => day(`2027-01-${10 + i}`, []))
    const result = await generate(days, people, { runs: 6 })
    const count = (id: string) => result.flatMap((d) => Object.values(d.assigned)).filter((p) => p === id).length
    expect(count('hugo')).toBeLessThan(count('daniel'))
  })
})
