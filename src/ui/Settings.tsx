import { useEffect, useRef, useState } from 'preact/hooks'
import { exportConfig, importConfig, ImportError } from '../domain/config'
import { ASSIGNMENTS, FREQUENCIES, MAX_PEOPLE, PREDEFINED, PRINTED, assignmentRole, predefinedFullName } from '../domain/definitions'
import { firstName } from '../domain/names'
import { newId } from '../domain/ids'
import { todayIso } from '../domain/dates'
import type { AssignmentId, Config, Person, PredefinedId } from '../domain/types'
import { useBack } from './back'
import { Icon } from './icons'
import { OptionList, ScreenHead, SelectRow, Sheet, TextRow, toast } from './kit'
import { saveFile } from './saveFile'
import type { ImportFailure, Text } from './i18n'
import { LanguageButton } from './Language'
import { getState, setConfig, useStore, useText } from './store'

const byName = (a: Person, b: Person) => a.name.localeCompare(b.name)

function summary(t: Text, language: 'en' | 'pt', p: Person) {
  if (!p.assignments.length) return t.noAssignments
  const names = p.assignments.length === ASSIGNMENTS.length ? t.allAssignments : ASSIGNMENTS.filter((a) => p.assignments.includes(a.id)).map((a) => a.name).join(', ')
  return p.frequency === 1 ? names : `${names}. ${FREQUENCIES.find((f) => f.value === p.frequency)?.name[language] ?? ''}`
}

function Frequency({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { language } = useStore()
  const t = useText()
  const at = Math.max(0, FREQUENCIES.findIndex((f) => f.value === value))
  return (
    <div class="scale" role="radiogroup" aria-label={t.howOften} style={{ '--at': at / (FREQUENCIES.length - 1) }}>
      {FREQUENCIES.map((f, i) => (
        <button key={f.value} role="radio" aria-checked={f.value === value} class={i <= at ? 'is-reached' : ''} onClick={() => onChange(f.value)}>
          <i /><span>{f.name[language]}</span>
        </button>
      ))}
    </div>
  )
}

function PersonCard({ person, open, isNew, onToggle, onChange, onDelete }: {
  person: Person; open: boolean; isNew: boolean; onToggle: () => void; onChange: (p: Person) => void; onDelete: () => void
}) {
  const [choosing, setChoosing] = useState(false)
  const { config, language } = useStore()
  const t = useText()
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
        <span class="card-title"><strong>{person.name.trim() || t.newPerson}</strong>{!open && <span>{summary(t, language, person)}</span>}</span>
        <Icon name="down" size={18} />
      </button>
      {open && (
        <div class="card-body">
          <TextRow label={t.fullName} value={person.name} placeholder={t.fullNameHint} autoFocus={isNew} onInput={(name) => onChange({ ...person, name })} />
          <TextRow label={t.scheduleName} value={person.scheduleName ?? ''} placeholder={firstName(person.name) || t.firstName}
            onInput={(scheduleName) => onChange({ ...person, scheduleName })} />
          <div class="block">
            <span class="row-label">{t.canDo}</span>
            <div class="chips">
              {ASSIGNMENTS.map((a) => (
                <button key={a.id} class="chip" aria-pressed={person.assignments.includes(a.id)} onClick={() => toggleAssignment(a.id)}>
                  <Icon name={a.icon} size={18} />{a.name}
                </button>
              ))}
            </div>
          </div>
          <div class="block">
            <span class="row-label">{t.howOften}</span>
            <Frequency value={person.frequency} onChange={(frequency) => onChange({ ...person, frequency })} />
          </div>
          <SelectRow label={t.recurringRole} empty={t.none} value={person.recurring.length ? person.recurring.map(predefinedFullName).join(', ') : null} onClick={() => setChoosing(true)} />
          <button class="button is-danger" onClick={onDelete}><Icon name="trash" />{t.deletePerson}</button>
        </div>
      )}
      {choosing && (
        <Sheet title={t.recurringRole} note={t.recurringNote} onClose={() => setChoosing(false)}>
          <OptionList onPick={(id) => toggleRecurring(id as PredefinedId)} options={PREDEFINED.filter((r) => r.meeting !== 'any').map((r) => {
            const holder = config.people.find((p) => p.id !== person.id && p.recurring.includes(r.id))
            return { id: r.id, name: predefinedFullName(r.id), note: holder ? t.nowHeldBy(holder.name) : undefined, selected: person.recurring.includes(r.id) }
          })} />
          <button class="button is-primary" onClick={() => setChoosing(false)}>{t.done}</button>
        </Sheet>
      )}
    </li>
  )
}

export function Settings({ onBack }: { onBack: () => void }) {
  const { config } = useStore()
  const t = useText()
  const [open, setOpen] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<Config | null>(null)
  const [error, setError] = useState<ImportFailure | null>(null)
  // The order holds still while a name is being typed.
  const [order, setOrder] = useState(() => [...config.people].sort(byName).map((p) => p.id))
  const input = useRef<HTMLInputElement>(null)
  const sort = () => setOrder([...getState().config.people].sort(byName).map((p) => p.id))

  const setPeople = (people: Person[]) => setConfig({ ...getState().config, people })
  const setNeeded = (id: AssignmentId, by: number) => {
    const current = getState().config
    setConfig({ ...current, needed: { ...current.needed, [id]: current.needed[id] + by } })
  }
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
    if (person.name.trim()) toast(t.personDeleted(person.name.trim()), () => { setConfig(before); sort() })
  }

  const doExport = async () => {
    const bytes = new TextEncoder().encode(exportConfig(getState().config))
    if (await saveFile(`smart-assignments-config-${todayIso()}.json`, 'application/json', bytes)) toast(t.exported)
  }
  const readImport = async (file?: File) => {
    if (!file) return
    try { setIncoming(importConfig(await file.text())) } catch (e) { setError(e instanceof ImportError ? e.code : 'unreadable') }
  }
  const applyImport = () => {
    if (!incoming) return
    const before = getState().config
    setConfig(incoming)
    setOpen(null)
    sort()
    setIncoming(null)
    toast(t.imported, before.people.length ? () => { setConfig(before); sort() } : undefined)
  }

  const people = order.map((id) => config.people.find((p) => p.id === id)).filter((p): p is Person => Boolean(p))
  const uncovered = ASSIGNMENTS.filter((a) => config.people.filter((p) => p.assignments.includes(a.id)).length < config.needed[a.id])

  return (
    <main class="screen">
      <ScreenHead title={t.configuration} onBack={leave}><LanguageButton /></ScreenHead>
      <div class="section-bar">
        <h2 class="section-title">{t.people}</h2>
        <button class="button is-small" onClick={add}><Icon name="plus" size={18} />{t.addPerson}</button>
      </div>
      {people.length > 0 && uncovered.length > 0 && <p class="hint">{t.uncovered(uncovered.map((a) => assignmentRole(a.id).name).join(', '))}</p>}
      {people.length ? (
        <ul class="cards">
          {people.map((p) => (
            <PersonCard key={p.id} person={p} open={open === p.id} isNew={fresh === p.id} onToggle={() => toggle(p.id)}
              onChange={(next) => setPeople(getState().config.people.map((o) => (o.id === p.id ? next : o)))} onDelete={() => remove(p)} />
          ))}
        </ul>
      ) : <p class="empty">{t.peopleEmpty}</p>}

      <h2 class="section-title">{t.perMeeting}</h2>
      <p class="hint">{t.perMeetingHint}</p>
      <div class="group">
        {ASSIGNMENTS.map((a) => (
          <div class="row" key={a.id}>
            <span class="row-icon"><Icon name={a.icon} size={20} /></span>
            <span class="row-label">{a.name}</span>
            <div class="counter">
              <button aria-label={t.fewer(a.name)} disabled={config.needed[a.id] <= 1} onClick={() => setNeeded(a.id, -1)}><Icon name="minus" size={18} /></button>
              <output aria-live="polite">{config.needed[a.id]}</output>
              <button aria-label={t.more(a.name)} disabled={config.needed[a.id] >= MAX_PEOPLE} onClick={() => setNeeded(a.id, 1)}><Icon name="plus" size={18} /></button>
            </div>
          </div>
        ))}
      </div>

      <h2 class="section-title">{t.heading}</h2>
      <div class="group">
        <TextRow label={t.title} value={config.title} placeholder={PRINTED.defaultTitle} onInput={(title) => setConfig({ ...getState().config, title })} />
        <TextRow label={t.congregation} value={config.subtitle} placeholder={t.optional} onInput={(subtitle) => setConfig({ ...getState().config, subtitle })} />
      </div>

      <h2 class="section-title">{t.importExport}</h2>
      <p class="hint">{t.importExportHint}</p>
      <div class="pair">
        <button class="button" onClick={() => input.current?.click()}><Icon name="upload" />{t.import}</button>
        <button class="button" disabled={!config.people.length} onClick={doExport}><Icon name="download" />{t.export}</button>
      </div>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => { readImport(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} />

      {incoming && (
        <Sheet title={t.importTitle} onClose={() => setIncoming(null)}
          note={t.importNote(incoming.people.length, config.people.length)}>
          <button class="button is-primary" onClick={applyImport}>{t.import}</button>
          <button class="button" onClick={() => setIncoming(null)}>{t.cancel}</button>
        </Sheet>
      )}
      {error && (
        <Sheet title={t.importFailed} note={t.importErrors[error]} onClose={() => setError(null)}>
          <button class="button is-primary" onClick={() => { setError(null); input.current?.click() }}>{t.chooseAnother}</button>
        </Sheet>
      )}
    </main>
  )
}
