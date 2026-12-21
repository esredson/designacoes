import { useEffect, useRef } from 'preact/hooks'
import { ASSIGNMENTS } from '../domain/definitions'
import { shortDate } from '../domain/dates'
import type { GenerationProgress } from '../domain/generate'
import type { Day } from '../domain/types'
import { Icon } from './icons'

const message = (p: GenerationProgress | null) =>
  !p ? 'Looking at who is free each day'
    : p.phase === 'availability' ? 'Everyone’s other roles are accounted for'
    : p.phase === 'balancing' ? `Balancing the load, attempt ${p.run} of ${p.runs}`
    : 'Done'

/** Shows the real schedule settling while the generator looks for a better balance. */
export function GenerateStage({ days, progress, names }: { days: Day[]; progress: GenerationProgress | null; names: Record<string, string> }) {
  const previous = useRef<(string | null)[][]>([])
  const before = previous.current
  useEffect(() => { if (progress) previous.current = progress.best })
  const share = !progress ? 0 : progress.phase === 'done' ? 1 : progress.run / progress.runs
  return (
    <section class="generating">
      <p class="generating-text" role="status">{message(progress)}</p>
      <div class="bar"><i style={{ transform: `scaleX(${share})` }} /></div>
      <div class="matrix" aria-hidden="true">
        <span />
        {ASSIGNMENTS.map((a) => <span key={a.id} class="matrix-head"><Icon name={a.icon} size={18} /></span>)}
        {days.map((d, row) => [
          <span key={d.id} class="matrix-date">{shortDate(d.date).slice(4)}</span>,
          ...ASSIGNMENTS.map((a, col) => {
            const id = progress?.best[row]?.[col]
            const changed = id && before[row]?.[col] !== id
            return <span key={`${d.id}${a.id}${changed ? id : ''}`} class={`matrix-cell ${id ? 'is-on' : ''} ${changed ? 'is-new' : ''}`}>{id ? names[id] : ''}</span>
          }),
        ])}
      </div>
    </section>
  )
}
