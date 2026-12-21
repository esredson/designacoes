import { useEffect, useRef, useState } from 'preact/hooks'
import { printedPeriod, todayIso, weekdayIndex } from '../domain/dates'
import { PRINTED } from '../domain/definitions'
import { generate, type GenerationProgress } from '../domain/generate'
import { newId } from '../domain/ids'
import { scheduleNames } from '../domain/names'
import { meetingsOf } from '../domain/slots'
import type { Day, Problem, SavedStage, Schedule } from '../domain/types'
import { extract, type ExtractionProgress } from '../extraction/extract'
import { useBack } from './back'
import { CheckStage } from './CheckStage'
import { DateSheet, type DateChoice } from './DateSheet'
import { ExportStage } from './ExportStage'
import { GenerateStage } from './GenerateStage'
import { Icon } from './icons'
import { problemText } from './i18n'
import { Notice, Sheet, toast } from './kit'
import { ReviewStage } from './ReviewStage'
import { saveFile } from './saveFile'
import { Stepper, type Stage } from './Stepper'
import { getState, saveSchedule, useStore, useText } from './store'

export interface DayActions {
  taken: string[]
  /** The day whose date just changed, so it can be pointed out in its new place. */
  moved: string | null
  change: (dayId: string, change: (day: Day) => Day) => void
  setDate: (dayId: string, choice: DateChoice) => void
  remove: (dayId: string) => void
}

type Files = { midweek?: File; weekend?: File }
const SAVED: Partial<Record<Stage, SavedStage>> = { 3: 'check', 5: 'review', 6: 'export' }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const byDate = (a: Day, b: Day) => a.date.localeCompare(b.date)

function FileSlot({ icon, title, hint, accept, file, onFile }: {
  icon: 'file' | 'image'; title: string; hint: string; accept: string; file?: File; onFile: (file: File | undefined) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const t = useText()
  return (
    <div class={`slot ${file ? 'is-filled' : ''}`}>
      <button class="slot-main" onClick={() => input.current?.click()}>
        <span class="slot-icon"><Icon name={file ? 'check' : icon} size={26} /></span>
        <span class="link-text"><strong>{title}</strong><span>{file ? file.name : hint}</span></span>
      </button>
      {file && <button class="icon-button" aria-label={t.removeFile(file.name)} onClick={() => onFile(undefined)}><Icon name="close" /></button>}
      <input ref={input} type="file" accept={accept} hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) onFile(f); e.currentTarget.value = '' }} />
    </div>
  )
}

function ReadingRow({ title, active, progress }: { title: string; active: boolean; progress: ExtractionProgress | undefined }) {
  const t = useText()
  if (!active) return null
  const done = progress ? progress.done / progress.total : 0
  const text = !progress ? t.waiting : done === 1 ? t.read : progress.source === 'weekend' && progress.total > 1 ? t.meetingOf(progress.done + 1, progress.total) : t.reading
  return (
    <div class="reading">
      <div class="reading-text"><strong>{title}</strong><span>{text}</span></div>
      <div class="bar"><i style={{ transform: `scaleX(${done})` }} /></div>
    </div>
  )
}

export function Flow({ scheduleId, onExit }: { scheduleId?: string; onExit: () => void }) {
  const { schedules, config } = useStore()
  const t = useText()
  const [id, setId] = useState(scheduleId)
  const schedule = schedules.find((s) => s.id === id)
  const entry = useRef<Stage>(!schedule ? 1 : schedule.stage === 'check' ? 3 : schedule.stage === 'review' ? 5 : 6)
  const [stage, setStage] = useState<Stage>(entry.current)
  const [files, setFiles] = useState<Files>({})
  const [reading, setReading] = useState<Partial<Record<'midweek' | 'weekend', ExtractionProgress>>>({})
  const [failure, setFailure] = useState<Problem[] | null>(null)
  const [progress, setProgress] = useState<GenerationProgress | null>(null)
  const [moved, setMoved] = useState<string | null>(null)
  const [asking, setAsking] = useState<'extract' | 'generate' | null>(null)
  const [addingDate, setAddingDate] = useState(false)
  const [pdf, setPdf] = useState<Uint8Array | null>(null)
  // Leaving a running stage makes its result irrelevant.
  const task = useRef(0)
  useEffect(() => () => { task.current++ }, [])

  const save = (change: Partial<Schedule>) => {
    const current = getState().schedules.find((s) => s.id === id)
    if (current) saveSchedule({ ...current, ...change })
  }
  const go = (next: Stage) => {
    task.current++
    setStage(next)
    setFailure(null)
    const saved = SAVED[next]
    if (saved) save({ stage: saved })
    window.scrollTo(0, 0)
  }

  const runExtraction = async () => {
    setAsking(null)
    go(2)
    const run = ++task.current
    setReading({})
    const [result] = await Promise.all([
      extract(files, getState().config.people, todayIso(), (p) => { if (task.current === run) setReading((r) => ({ ...r, [p.source]: p })) }),
      wait(900),
    ])
    if (task.current !== run) return
    if (!result.days.length) { setFailure(result.problems); return }
    await wait(450)
    if (task.current !== run) return
    openWith(result.days, result.problems)
  }
  const openWith = (days: Day[], problems: Problem[]) => {
    const next: Schedule = { id: id ?? newId(), createdAt: schedule?.createdAt ?? Date.now(), stage: 'check', generated: false, days, problems, names: {} }
    saveSchedule(next)
    setId(next.id)
    setFailure(null)
    setStage(3)
    window.scrollTo(0, 0)
  }

  const runGeneration = async () => {
    setAsking(null)
    if (!schedule) return
    go(4)
    const run = ++task.current
    setProgress(null)
    await wait(500)
    const days = await generate(schedule.days, getState().config.people, getState().config.needed, {
      onProgress: async (p) => {
        if (task.current !== run) return
        setProgress(p)
        await wait(p.phase === 'availability' ? 500 : p.phase === 'done' ? 700 : 70)
      },
    })
    if (task.current !== run) return
    save({ days, generated: true, stage: 'review' })
    setStage(5)
    window.scrollTo(0, 0)
  }

  const back = () => {
    if (stage === entry.current) onExit()
    else if (stage === 2) go(1)
    else if (stage === 3) go(1)
    else if (stage === 4 || stage === 5) go(3)
    else go(5)
  }
  useBack(back)

  const changeDays = (days: Day[]) => save({ days: [...days].sort(byDate) })
  const pointOut = (dayId: string) => {
    setMoved(dayId)
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`day-${dayId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })))
    setTimeout(() => setMoved(null), 1800)
  }
  const days = schedule?.days ?? []
  const actions: DayActions = {
    taken: days.map((d) => d.date),
    moved,
    change: (dayId, change) => changeDays(days.map((d) => (d.id === dayId ? change(d) : d))),
    setDate: (dayId, choice) => {
      const before = days.find((d) => d.id === dayId)!
      changeDays(days.map((d) => (d.id === dayId ? { ...d, ...choice } : d)))
      if (choice.date !== before.date) pointOut(dayId)
    },
    remove: (dayId) => {
      const day = days.find((d) => d.id === dayId)!
      changeDays(days.filter((d) => d.id !== dayId))
      toast(t.dateRemoved(t.shortDate(day.date)), () => changeDays([...(getState().schedules.find((s) => s.id === id)?.days ?? []), day]))
    },
  }
  const addDate = ({ date, noMeeting }: DateChoice) => {
    const weekend = [0, 6].includes(weekdayIndex(date))
    const day: Day = { id: newId(), date, meeting: weekend ? 'weekend' : 'midweek', predefined: [], unlisted: [], assigned: {}, noMeeting }
    changeDays([...days, day])
    setAddingDate(false)
    pointOut(day.id)
  }

  const savePdf = async () => {
    if (!pdf || !schedule) return
    const name = `${PRINTED.defaultTitle} ${printedPeriod(actions.taken).toLowerCase()}.pdf`
    if (await saveFile(name, 'application/pdf', pdf)) toast(t.pdfSaved)
  }

  const hasFiles = Boolean(files.midweek || files.weekend)
  const reachable: Stage[] = stage === 2 || stage === 4 ? [] : [
    ...(entry.current === 1 ? [1 as Stage] : []), ...(schedule ? [3 as Stage] : []), ...(schedule?.generated && days.length ? [5 as Stage, 6 as Stage] : []),
  ]

  return (
    <main class="screen has-actions">
      <Stepper stage={stage} reachable={reachable} onGo={go} onClose={onExit} />

      {stage === 1 && (
        <>
          <p class="lead">{t.attachLead}</p>
          <FileSlot icon="file" title={t.midweekMeeting} hint={t.attachPdf} accept="application/pdf" file={files.midweek} onFile={(midweek) => setFiles((f) => ({ ...f, midweek }))} />
          <FileSlot icon="image" title={t.weekendMeeting} hint={t.attachImage} accept="image/*" file={files.weekend} onFile={(weekend) => setFiles((f) => ({ ...f, weekend }))} />
        </>
      )}
      {stage === 2 && !failure && (
        <section class="readings">
          <ReadingRow title={t.midweekFile} active={Boolean(files.midweek)} progress={reading.midweek} />
          <ReadingRow title={t.weekendFile} active={Boolean(files.weekend)} progress={reading.weekend} />
          <p class="hint">{t.readHere}</p>
        </section>
      )}
      {stage === 2 && failure && <Notice tone="red" title={t.nothingFound}>{failure.map((f) => <p key={f.code}>{problemText(t, f)}</p>)}</Notice>}
      {stage === 3 && schedule && <CheckStage schedule={schedule} actions={actions} />}
      {stage === 3 && <button class="button" onClick={() => setAddingDate(true)}><Icon name="plus" />{t.addDate}</button>}
      {stage === 4 && <GenerateStage days={days} needed={config.needed} progress={progress} names={scheduleNames(config.people)} />}
      {stage === 5 && schedule && <ReviewStage schedule={schedule} actions={actions} />}
      {stage === 6 && schedule && <ExportStage schedule={schedule} onReady={setPdf} />}

      <footer class="actions">
        {stage === 1 && <button class="button is-primary" disabled={!hasFiles} onClick={() => (schedule ? setAsking('extract') : runExtraction())}>{t.next}</button>}
        {stage === 2 && !failure && <button class="button" onClick={back}>{t.cancel}</button>}
        {stage === 2 && failure && (
          <>
            <button class="button" onClick={() => openWith([], [])}>{t.enterByHand}</button>
            <button class="button is-primary" onClick={() => go(1)}>{t.changeFiles}</button>
          </>
        )}
        {stage === 3 && <button class="button is-primary" disabled={!meetingsOf(days).length} onClick={() => (schedule?.generated ? setAsking('generate') : runGeneration())}>{t.generate}</button>}
        {stage === 4 && <button class="button" onClick={back}>{t.cancel}</button>}
        {stage === 5 && (
          <>
            <button class="button" onClick={() => setAsking('generate')}><Icon name="refresh" size={20} />{t.tryAgain}</button>
            <button class="button is-primary" disabled={!days.length} onClick={() => go(6)}>{t.next}</button>
          </>
        )}
        {stage === 6 && (
          <>
            <button class="button" onClick={onExit}>{t.finish}</button>
            <button class="button is-primary" disabled={!pdf} onClick={savePdf}><Icon name="download" size={20} />{t.savePdf}</button>
          </>
        )}
      </footer>

      {asking === 'extract' && (
        <Sheet title={t.readAgainTitle} note={t.readAgainText} onClose={() => setAsking(null)}>
          <button class="button is-primary" onClick={runExtraction}>{t.readAgain}</button>
          <button class="button" onClick={() => { setAsking(null); go(3) }}>{t.keepMine}</button>
        </Sheet>
      )}
      {asking === 'generate' && (
        <Sheet title={t.generateAgainTitle} note={t.generateAgainText} onClose={() => setAsking(null)}>
          <button class="button is-primary" onClick={runGeneration}>{t.generateAgain}</button>
          <button class="button" onClick={() => { setAsking(null); if (stage !== 5) go(5) }}>{t.keepCurrent}</button>
        </Sheet>
      )}
      {addingDate && <DateSheet title={t.addDate} value={null} taken={actions.taken} onSave={addDate} onClose={() => setAddingDate(false)} />}
    </main>
  )
}
