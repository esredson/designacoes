import { describe, expect, it } from 'vitest'
import { findIssues, overlapFor } from '../src/domain/conflicts'
import { cheapestCover } from '../src/domain/cover'
import { generate } from '../src/domain/generate'
import { spacingScore, varietyScore, workloadScore, type Grid } from '../src/domain/score'
import { defaultCounts, personIn, slotsFor } from '../src/domain/slots'
import type { Day, PredefinedId } from '../src/domain/types'
import { people } from './people'

const grid = (rows: number[][]): Grid => rows.map((r) => Int16Array.from(r))
const needed = defaultCounts(), slots = slotsFor(needed)
const issuesOf = (days: Day[]) => findIssues(days, slots)
const pair = [{ frequency: 1, assignments: [0, 1] }, { frequency: 1, assignments: [0, 1] }]

describe('scores match the Python version', () => {
  it('spacing', () => {
    expect(spacingScore(grid([[0, 1], [0, -1], [1, -1]]), pair)).toBeCloseTo(0.75)
    expect(spacingScore(grid([[0, -1], [-1, -1], [-1, 1], [-1, -1], [0, -1]]), pair)).toBeCloseTo(0.125)
  })
  it('variety', () => {
    expect(varietyScore(grid([[0, 0], [0, 0], [1, -1], [1, -1], [1, -1], [1, -1]]), pair, [0, 1])).toBeCloseTo(2)
  })
  it('variety counts a role with two places a day per place', () => {
    const both = [{ frequency: 1, assignments: [0, 1] }]
    expect(varietyScore(grid([[0, -1, -1], [-1, 0, -1], [-1, -1, 0]]), both, [0, 1, 1])).toBeCloseTo(0)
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
    for (const d of await generate(days, people, needed, { runs: 3 })) {
      expect(d.assigned.microphone).toHaveLength(2)
      expect(new Set(slots.map((s) => personIn(d, s))).size).toBe(4)
      for (const slot of slots) {
        const person = people.find((p) => p.id === personIn(d, slot))!
        expect(person.assignments).toContain(slot.role)
        expect(overlapFor(d, person.id, slot.role)?.level).not.toBe('prohibited')
      }
    }
  })
  it('keeps clear of avoidable overlaps when there is someone else', async () => {
    const days = Array.from({ length: 8 }, (_, i) => day(`2027-01-${10 + i}`, [['fieldMinistry', people[i % 7].id], ['finalPrayer', people[(i + 1) % 7].id]]))
    expect(issuesOf(await generate(days, people, needed, { runs: 3 }))).toEqual([])
  })
  it('uses exactly as many avoidable overlaps as a day needs, and reports them', async () => {
    // Five people, two in field ministry: three are free for four assignments.
    const days = [day('2027-01-06', [['fieldMinistry', 'daniel'], ['fieldMinistry', 'marcos']])]
    const issues = issuesOf(await generate(days, few, needed, { runs: 3 }))
    expect(issues).toHaveLength(1)
    expect(issues[0].overlap).toEqual({ level: 'avoidable', roles: ['fieldMinistry'] })
  })
  it('lets the final prayer go with a microphone without calling it an overlap', () => {
    const d = day('2027-01-06', [['finalPrayer', 'daniel']])
    expect(overlapFor(d, 'daniel', 'microphone')).toBeNull()
    expect(overlapFor(d, 'daniel', 'attendant')?.level).toBe('avoidable')
  })
  it('leaves an assignment open instead of failing', async () => {
    const days = [day('2027-01-06', [['midweekChairman', 'daniel'], ['treasures', 'marcos']])]
    const result = await generate(days, few, needed, { runs: 2 })
    expect(issuesOf(result).filter((i) => !i.personId)).toHaveLength(1)
  })
  it('gives less to people with a lower frequency', async () => {
    const days = Array.from({ length: 9 }, (_, i) => day(`2027-01-${10 + i}`, []))
    const result = await generate(days, people, needed, { runs: 6 })
    const count = (id: string) => result.flatMap((d) => Object.values(d.assigned).flat()).filter((p) => p === id).length
    expect(count('hugo')).toBeLessThan(count('daniel'))
  })
  it('fills as many places as the configuration asks for', async () => {
    const more = { attendant: 2, microphone: 2, audioVideo: 1 }
    const days = Array.from({ length: 5 }, (_, i) => day(`2027-01-${10 + i}`, []))
    const result = await generate(days, people, more, { runs: 2 })
    expect(result.map((d) => d.assigned.attendant?.length)).toEqual([2, 2, 2, 2, 2])
    expect(findIssues(result, slotsFor(more))).toEqual([])
  })
  it('skips dates without a meeting', async () => {
    const days = [day('2027-01-06', []), { ...day('2027-01-09', []), noMeeting: { reason: 'Assembleia' } }, day('2027-01-13', [])]
    const result = await generate(days, people, needed, { runs: 2 })
    expect(result.map((d) => Object.keys(d.assigned).length)).toEqual([3, 0, 3])
    expect(issuesOf(result)).toEqual([])
  })
})

describe('cheapestCover', () => {
  it('finds the same lowest cost as trying everything', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const brute = (costs: number[][], i = 0, used = new Set<number>()): number => i === costs.length ? 0
      : Math.min(1000 + brute(costs, i + 1, used), ...costs[i].map((c, p) => (c === Infinity || used.has(p) ? Infinity : c + brute(costs, i + 1, new Set([...used, p])))))
    for (let round = 0; round < 300; round++) {
      const costs = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => [0, 1, Infinity, Infinity][Math.floor(random() * 4)]))
      const row = [...cheapestCover(costs, 1000, random)]
      const taken = row.filter((p) => p >= 0)
      expect(new Set(taken).size).toBe(taken.length)
      expect(row.reduce((sum, p, i) => sum + (p < 0 ? 1000 : costs[i][p]), 0)).toBe(brute(costs))
    }
  })
})
