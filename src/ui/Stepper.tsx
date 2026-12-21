import { Icon } from './icons'
import { LanguageButton } from './Language'
import { useText } from './store'

export type Stage = 1 | 2 | 3 | 4 | 5 | 6

export function Stepper({ stage, reachable, onGo, onClose }: { stage: Stage; reachable: Stage[]; onGo: (s: Stage) => void; onClose: () => void }) {
  const t = useText()
  return (
    <header class="stepper">
      <div class="stepper-top">
        <h1>{t.stages[stage - 1]}</h1>
        <div class="head-tools">
          <LanguageButton />
          <button class="icon-button" aria-label={t.closeFlow} onClick={onClose}><Icon name="close" /></button>
        </div>
      </div>
      <ol>
        {t.stages.map((name, i) => {
          const n = (i + 1) as Stage
          const state = n === stage ? 'is-current' : n < stage ? 'is-done' : ''
          const inside = n < stage ? <Icon name="check" size={15} /> : <b>{n}</b>
          return (
            <li key={n} class={state} aria-current={n === stage ? 'step' : undefined}>
              {n !== stage && reachable.includes(n)
                ? <button aria-label={t.step(n, name)} onClick={() => onGo(n)}>{inside}</button>
                : <span aria-label={t.step(n, name)}>{inside}{n === stage && <em>{t.stagesShort[i]}</em>}</span>}
            </li>
          )
        })}
      </ol>
    </header>
  )
}
