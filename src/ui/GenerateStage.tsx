import { useEffect, useRef } from 'preact/hooks'
import type { GenerationProgress } from '../domain/generate'
import { meetingsOf, slotsFor, type Counts } from '../domain/slots'
import type { Day } from '../domain/types'
import type { Text } from './i18n'
import { nameSize, ScheduleTable } from './ScheduleTable'
import { useText } from './store'

const message = (t: Text, p: GenerationProgress | null) =>
  !p ? t.phaseStart : p.phase === 'availability' ? t.phaseReady : p.phase === 'balancing' ? t.phaseBalancing(p.run, p.runs) : t.phaseDone

/** Shows the real schedule settling while the generator looks for a better balance. */
export function GenerateStage({ days, needed, progress, names }: { days: Day[]; needed: Counts; progress: GenerationProgress | null; names: Record<string, string> }) {
  const t = useText()
  const previous = useRef<(string | null)[][]>([])
  const before = previous.current
  useEffect(() => { if (progress) previous.current = progress.best })
  const share = !progress ? 0 : progress.phase === 'done' ? 1 : progress.run / progress.runs
  const meetings = meetingsOf(days)
  return (
    <section class="generating">
      <p class="generating-text" role="status">{message(t, progress)}</p>
      <div class="bar"><i style={{ transform: `scaleX(${share})` }} /></div>
      <ScheduleTable days={days} slots={slotsFor(needed)} cell={(day, _, column) => {
        const row = meetings.indexOf(day)
        const id = progress?.best[row]?.[column]
        const changed = id && before[row]?.[column] !== id
        return <span key={changed ? id : 'same'} class={`table-cell ${id ? nameSize(names[id]) : 'is-blank'} ${changed ? 'is-new' : ''}`}>{id ? names[id] : ''}</span>
      }} />
    </section>
  )
}
