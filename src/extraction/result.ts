import { findPerson } from '../domain/names'
import { predefinedRole, rolesOfMeeting } from '../domain/definitions'
import { newId } from '../domain/ids'
import type { Day, Meeting, Person, PredefinedEntry, PredefinedId, Problem } from '../domain/types'

export interface ExtractionResult { days: Day[]; problems: Problem[] }

/** Collects what is read for one date, in the order of the meeting. */
export class DayBuilder {
  private entries: PredefinedEntry[] = []
  private unlisted: string[] = []

  constructor(readonly date: string, readonly meeting: Meeting, private people: Person[]) {}

  /** True once a role that only one person can hold has somebody or some name in it. */
  has(role: PredefinedId) {
    return this.entries.some((e) => e.role === role && e.personId !== null)
  }

  /** Tries each candidate in turn; the first one is what gets reported if none is known. */
  add(role: PredefinedId, ...candidates: string[]) {
    const names = candidates.map((c) => c.trim()).filter(Boolean)
    if (!names.length || (this.has(role) && !predefinedRole(role).multiple)) return
    for (const name of names) {
      const match = findPerson(name, this.people)
      if (!match) continue
      if (predefinedRole(role).multiple && this.entries.some((e) => e.role === role && e.personId === match.personId)) return
      this.put({ id: newId(), role, personId: match.personId, ...(match.certain ? {} : { readAs: names[0] }) })
      return
    }
    if (predefinedRole(role).multiple) {
      if (!this.unlisted.includes(names[0])) this.unlisted.push(names[0])
    } else {
      this.put({ id: newId(), role, personId: null, readAs: names[0] })
    }
  }

  private put(entry: PredefinedEntry) {
    if (!predefinedRole(entry.role).multiple) this.entries = this.entries.filter((e) => e.role !== entry.role)
    this.entries.push(entry)
  }

  build(): Day {
    const order = rolesOfMeeting(this.meeting)
    // Every single-person role gets a row, so a gap in the reading is visible.
    for (const role of order) {
      if (role.meeting === 'any' || role.multiple || this.entries.some((e) => e.role === role.id)) continue
      const holder = this.people.find((p) => p.recurring.includes(role.id))
      this.entries.push({ id: newId(), role: role.id, personId: holder?.id ?? null })
    }
    for (const role of order.filter((r) => r.multiple && r.meeting !== 'any')) {
      if (this.entries.some((e) => e.role === role.id)) continue
      const holder = this.people.find((p) => p.recurring.includes(role.id))
      if (holder) this.entries.push({ id: newId(), role: role.id, personId: holder.id })
    }
    const rank = new Map(order.map((r, i) => [r.id, i]))
    const predefined = this.entries
      .map((e, i) => ({ e, i }))
      .sort((a, b) => rank.get(a.e.role)! - rank.get(b.e.role)! || a.i - b.i)
      .map(({ e }) => e)
    return { id: newId(), date: this.date, meeting: this.meeting, predefined, unlisted: this.unlisted, assigned: {} }
  }
}
