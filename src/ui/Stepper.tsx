import { Icon } from './icons'

export const STAGES = [
  { short: 'Attach', name: 'Attach the files' },
  { short: 'Extract', name: 'Read the files' },
  { short: 'Check', name: 'Check the extraction' },
  { short: 'Generate', name: 'Generate the assignments' },
  { short: 'Review', name: 'Review the assignments' },
  { short: 'Export', name: 'Export to PDF' },
]
export type Stage = 1 | 2 | 3 | 4 | 5 | 6

export function Stepper({ stage, reachable, onGo, onClose }: { stage: Stage; reachable: Stage[]; onGo: (s: Stage) => void; onClose: () => void }) {
  return (
    <header class="stepper">
      <div class="stepper-top">
        <h1>{STAGES[stage - 1].name}</h1>
        <button class="icon-button" aria-label="Close and go to the start" onClick={onClose}><Icon name="close" /></button>
      </div>
      <ol>
        {STAGES.map((s, i) => {
          const n = (i + 1) as Stage
          const state = n === stage ? 'is-current' : n < stage ? 'is-done' : ''
          const inside = n < stage ? <Icon name="check" size={15} /> : <b>{n}</b>
          return (
            <li key={n} class={state} aria-current={n === stage ? 'step' : undefined}>
              {n !== stage && reachable.includes(n)
                ? <button aria-label={`Step ${n}, ${s.name}`} onClick={() => onGo(n)}>{inside}</button>
                : <span aria-label={`Step ${n}, ${s.name}`}>{inside}{n === stage && <em>{s.short}</em>}</span>}
            </li>
          )
        })}
      </ol>
    </header>
  )
}
