import { useEffect, useRef, useState } from 'preact/hooks'
import { exportConfig, importConfig } from '../domain/config'
import { ASSIGNMENTS, FREQUENCIES, PREDEFINED, PRINTED, assignmentRole, predefinedFullName } from '../domain/definitions'
import { firstName } from '../domain/names'
import { newId } from '../domain/ids'
import { todayIso } from '../domain/dates'
import type { AssignmentId, Config, Person, PredefinedId } from '../domain/types'
import { useBack } from './back'
import { Icon } from './icons'
import { OptionList, ScreenHead, SelectRow, Sheet, TextRow, toast } from './kit'
import { saveFile } from './saveFile'
import { getState, setConfig, useStore } from './store'

const byName = (a: Person, b: Person) => a.name.localeCompare(b.name)
const frequencyName = (value: number) => FREQUENCIES.find((f) => f.value === value)?.name ?? 'Normal'

function summary(p: Person) {
  if (!p.assignments.length) return 'No assignments yet'
  const names = p.assignments.length === ASSIGNMENTS.length ? 'All assignments' : ASSIGNMENTS.filter((a) => p.assignments.includes(a.id)).map((a) => a.name).join(', ')
  return p.frequency === 1 ? names : `${names}. ${frequencyName(p.frequency)}`
}

function Frequency({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const at = Math.max(0, FREQUENCIES.findIndex((f) => f.value === value))
  return (
    <div class="scale" role="radiogroup" aria-label="How often" style={{ '--at': at / (FREQUENCIES.length - 1) }}>
      {FREQUENCIES.map((f, i) => (
        <button key={f.value} role="radio" aria-checked={f.value === value} class={i <= at ? 'is-reached' : ''} onClick={() => onChange(f.value)}>
          <i /><span>{f.name}</span>
        </button>
      ))}
    </div>
  )
}

function PersonCard({ person, open, isNew, onToggle, onChange, onDelete }: {
  person: Person; open: boolean; isNew: boolean; onToggle: () => void; onChange: (p: Person) => void; onDelete: () => void
}) {
  const [choosing, setChoosing] = useState(false)
  const { config } = useStore()
  const toggleAssignment = (id: AssignmentId) => onChange({
    ...person, assignments: ASSIGNMENTS.map((a) => a.id).filter((a) => (a === id) !== person.assignments.includes(a)),
  })
  const toggleRecurring = (id: PredefinedId) => {
    const has = person.recurring.includes(id)
    const people = getState().config.people.map((p) =>
      p.id === person.id ? { ...p, recurring: has ? p.recurring.filter((r) => r !== id) : [...p.recurring, id] }
        // A recurring role belongs to one person at a time.
        : { ...p, recurring: p.recurring.filter((r) => r !== id) })
    setConfig({ ...getState().config, people })
  }
  return (
    <li class={`card ${open ? 'is-open' : ''}`}>
      <button class="card-head" aria-expanded={open} onClick={onToggle}>
        <span class="card-title"><strong>{person.name.trim() || 'New person'}</strong>{!open && <span>{summary(person)}</span>}</span>
        <Icon name="down" size={18} />
      </button>
      {open && (
        <div class="card-body">
          <TextRow label="Full name" value={person.name} placeholder="As printed in the files" autoFocus={isNew} onInput={(name) => onChange({ ...person, name })} />
          <TextRow label="Name on the schedule" value={person.scheduleName ?? ''} placeholder={firstName(person.name) || 'First name'}
            onInput={(scheduleName) => onChange({ ...person, scheduleName })} />
          <div class="block">
            <span class="row-label">Can be assigned to</span>
            <div class="chips">
              {ASSIGNMENTS.map((a) => (
                <button key={a.id} class="chip" aria-pressed={person.assignments.includes(a.id)} onClick={() => toggleAssignment(a.id)}>
                  <Icon name={a.icon} size={18} />{a.name}
                </button>
              ))}
            </div>
          </div>
          <div class="block">
            <span class="row-label">How often</span>
            <Frequency value={person.frequency} onChange={(frequency) => onChange({ ...person, frequency })} />
          </div>
          <SelectRow label="Recurring role" empty="None" value={person.recurring.length ? person.recurring.map(predefinedFullName).join(', ') : null} onClick={() => setChoosing(true)} />
          <button class="button is-danger" onClick={onDelete}><Icon name="trash" />Delete person</button>
        </div>
      )}
      {choosing && (
        <Sheet title="Recurring role" note="Filled in for this person at every meeting where the files name nobody." onClose={() => setChoosing(false)}>
          <OptionList onPick={(id) => toggleRecurring(id as PredefinedId)} options={PREDEFINED.filter((r) => r.meeting !== 'any').map((r) => {
            const holder = config.people.find((p) => p.id !== person.id && p.recurring.includes(r.id))
            return { id: r.id, name: predefinedFullName(r.id), note: holder ? `Now ${holder.name}` : undefined, selected: person.recurring.includes(r.id) }
          })} />
          <button class="button is-primary" onClick={() => setChoosing(false)}>Done</button>
        </Sheet>
      )}
    </li>
  )
}

export function Settings({ onBack }: { onBack: () => void }) {
  const { config } = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<Config | null>(null)
  const [error, setError] = useState<string | null>(null)
  // The order holds still while a name is being typed.
  const [order, setOrder] = useState(() => [...config.people].sort(byName).map((p) => p.id))
  const input = useRef<HTMLInputElement>(null)
  const sort = () => setOrder([...getState().config.people].sort(byName).map((p) => p.id))

  const setPeople = (people: Person[]) => setConfig({ ...getState().config, people })
  const dropUnnamed = () => {
    const people = getState().config.people
    if (people.some((p) => !p.name.trim())) setPeople(people.filter((p) => p.name.trim()))
  }
  useEffect(() => dropUnnamed, [])
  const leave = () => { dropUnnamed(); onBack() }
  useBack(leave)

  const toggle = (id: string) => {
    dropUnnamed()
    sort()
    setFresh(null)
    setOpen(open === id ? null : id)
  }
  const add = () => {
    dropUnnamed()
    const person: Person = { id: newId(), name: '', assignments: ASSIGNMENTS.map((a) => a.id), frequency: 1, recurring: [] }
    setPeople([...getState().config.people, person])
    setOrder([person.id, ...getState().config.people.filter((p) => p.id !== person.id).sort(byName).map((p) => p.id)])
    setFresh(person.id)
    setOpen(person.id)
  }
  const remove = (person: Person) => {
    const before = getState().config
    setPeople(before.people.filter((p) => p.id !== person.id))
    setOpen(null)
    if (person.name.trim()) toast(`${person.name.trim()} deleted`, () => { setConfig(before); sort() })
  }

  const doExport = async () => {
    const bytes = new TextEncoder().encode(exportConfig(getState().config))
    if (await saveFile(`smart-assignments-config-${todayIso()}.json`, 'application/json', bytes)) toast('Configuration exported')
  }
  const readImport = async (file?: File) => {
    if (!file) return
    try { setIncoming(importConfig(await file.text())) } catch (e) { setError(e instanceof Error ? e.message : 'This file could not be read.') }
  }
  const applyImport = () => {
    if (!incoming) return
    const before = getState().config
    setConfig(incoming)
    setOpen(null)
    sort()
    setIncoming(null)
    toast('Configuration imported', before.people.length ? () => { setConfig(before); sort() } : undefined)
  }

  const people = order.map((id) => config.people.find((p) => p.id === id)).filter((p): p is Person => Boolean(p))
  const uncovered = ASSIGNMENTS.filter((a) => !config.people.some((p) => p.assignments.includes(a.id)))

  return (
    <main class="screen">
      <ScreenHead title="Configuration" onBack={leave} />
      <div class="section-bar">
        <h2 class="section-title">People</h2>
        <button class="button is-small" onClick={add}><Icon name="plus" size={18} />Add person</button>
      </div>
      {people.length > 0 && uncovered.length > 0 && <p class="hint">Nobody can do {uncovered.map((a) => assignmentRole(a.id).name).join(', ')} yet.</p>}
      {people.length ? (
        <ul class="cards">
          {people.map((p) => (
            <PersonCard key={p.id} person={p} open={open === p.id} isNew={fresh === p.id} onToggle={() => toggle(p.id)}
              onChange={(next) => setPeople(getState().config.people.map((o) => (o.id === p.id ? next : o)))} onDelete={() => remove(p)} />
          ))}
        </ul>
      ) : <p class="empty">Add each person who can be assigned, or import a configuration below.</p>}

      <h2 class="section-title">Printed heading</h2>
      <div class="group">
        <TextRow label="Title" value={config.title} placeholder={PRINTED.defaultTitle} onInput={(title) => setConfig({ ...getState().config, title })} />
        <TextRow label="Congregation" value={config.subtitle} placeholder="Optional" onInput={(subtitle) => setConfig({ ...getState().config, subtitle })} />
      </div>

      <h2 class="section-title">Import and export</h2>
      <p class="hint">Keep a copy, or move the people and heading to another phone. The config.json of the earlier version works too.</p>
      <div class="pair">
        <button class="button" onClick={() => input.current?.click()}><Icon name="upload" />Import</button>
        <button class="button" disabled={!config.people.length} onClick={doExport}><Icon name="download" />Export</button>
      </div>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => { readImport(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} />

      {incoming && (
        <Sheet title="Import this configuration?" onClose={() => setIncoming(null)}
          note={`It has ${incoming.people.length} people${config.people.length ? ` and replaces the ${config.people.length} you have now` : ''}.`}>
          <button class="button is-primary" onClick={applyImport}>Import</button>
          <button class="button" onClick={() => setIncoming(null)}>Cancel</button>
        </Sheet>
      )}
      {error && (
        <Sheet title="Nothing was imported" note={error} onClose={() => setError(null)}>
          <button class="button is-primary" onClick={() => { setError(null); input.current?.click() }}>Choose another file</button>
        </Sheet>
      )}
    </main>
  )
}
