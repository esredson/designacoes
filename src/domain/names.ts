import type { Person } from './types'

/** Port of Python's difflib.SequenceMatcher.ratio(), which the original extractors relied on. */
export function similarity(a: string, b: string): number {
  if (!a.length && !b.length) return 1
  const count = (alo: number, ahi: number, blo: number, bhi: number): number => {
    let bi = alo, bj = blo, size = 0
    let previous = new Map<number, number>()
    for (let i = alo; i < ahi; i++) {
      const current = new Map<number, number>()
      for (let j = blo; j < bhi; j++) {
        if (a[i] !== b[j]) continue
        const k = (previous.get(j - 1) ?? 0) + 1
        current.set(j, k)
        if (k > size) { bi = i - k + 1; bj = j - k + 1; size = k }
      }
      previous = current
    }
    return size ? size + count(alo, bi, blo, bj) + count(bi + size, ahi, bj + size, bhi) : 0
  }
  return (2 * count(0, a.length, 0, b.length)) / (a.length + b.length)
}

export const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export interface PersonMatch { personId: string; certain: boolean }

/** Finds who a printed name refers to: exact, then partial, then a close spelling. */
export function findPerson(text: string, people: Person[]): PersonMatch | null {
  const wanted = fold(text)
  if (wanted.length < 2) return null
  const known = people.filter((p) => p.name.trim()).map((p) => ({ id: p.id, name: fold(p.name), alias: fold(p.scheduleName ?? '') }))

  const exact = known.find((p) => p.name === wanted) ?? known.find((p) => p.alias === wanted)
  if (exact) return { personId: exact.id, certain: true }

  const contained = known.find((p) => wanted.includes(p.name))
  if (contained) return { personId: contained.id, certain: true }

  if (wanted.length >= 3) {
    const starting = known.filter((p) => p.name.startsWith(wanted))
    if (starting.length) return { personId: starting[0].id, certain: starting.length === 1 }
  }

  let best: { id: string; score: number } | null = null
  for (const p of known) {
    const score = similarity(p.name, wanted)
    if (score >= 0.8 && (!best || score > best.score)) best = { id: p.id, score }
  }
  return best ? { personId: best.id, certain: false } : null
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''

/** Printed names: the chosen one, else the first name, with an initial when two people share it. */
export function scheduleNames(people: Person[]): Record<string, string> {
  const result: Record<string, string> = {}
  const base = (p: Person) => p.scheduleName?.trim() || firstName(p.name)
  for (const p of people) {
    const name = base(p)
    const words = p.name.trim().split(/\s+/)
    const shared = !p.scheduleName?.trim() && words.length > 1 && people.some((o) => o.id !== p.id && fold(base(o)) === fold(name))
    result[p.id] = shared ? `${name} ${words[words.length - 1][0]}.` : name
  }
  return result
}
