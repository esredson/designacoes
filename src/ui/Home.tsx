import { useState } from 'preact/hooks'
import { ASSIGNMENTS } from '../domain/definitions'
import { periodName, shortDate } from '../domain/dates'
import type { Schedule } from '../domain/types'
import type { Route } from './App'
import { Icon } from './icons'
import { Sheet, toast } from './kit'
import { STAGES } from './Stepper'
import { getState, setSchedules, useStore } from './store'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function describe(s: Schedule) {
  if (s.stage !== 'export') return `Stopped at step ${s.stage === 'check' ? 3 : 5}, ${STAGES[s.stage === 'check' ? 2 : 4].name.toLowerCase()}`
  const first = s.days[0], last = s.days[s.days.length - 1]
  return first ? `${shortDate(first.date)} to ${shortDate(last.date)}, ${plural(s.days.length, 'meeting', 'meetings')}` : 'No meetings'
}

/** The schedule in miniature: one row per meeting, one mark per assignment. */
const Miniature = ({ schedule }: { schedule: Schedule }) => (
  <span class="miniature" aria-hidden="true">
    {schedule.days.slice(0, 9).map((d) => (
      <span key={d.id}>{ASSIGNMENTS.map((a) => <i key={a.id} class={d.assigned[a.id] ? `is-on ${d.meeting}` : ''} />)}</span>
    ))}
  </span>
)

export function Home({ go }: { go: (route: Route) => void }) {
  const { config, schedules } = useStore()
  const [menu, setMenu] = useState<Schedule | null>(null)
  const ready = config.people.length > 0

  const remove = (schedule: Schedule) => {
    const before = getState().schedules
    setSchedules(before.filter((s) => s.id !== schedule.id))
    setMenu(null)
    toast('Schedule deleted', () => setSchedules(before))
  }

  return (
    <main class="screen">
      <h1 class="app-name">Smart<br />Assignments</h1>

      <section class="hero">
        <div class="hero-grid" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} />)}</div>
        {ready ? (
          <>
            <h2>Plan the next meetings</h2>
            <p>Attach the midweek PDF and the weekend image. The dates and the roles already given come from them.</p>
            <button class="button is-light" onClick={() => go({ screen: 'flow' })}><Icon name="plus" />New schedule</button>
          </>
        ) : (
          <>
            <h2>Start with your people</h2>
            <p>Add who can be assigned, or import a configuration you already have.</p>
            <button class="button is-light" onClick={() => go({ screen: 'settings' })}><Icon name="people" />Set up people</button>
          </>
        )}
      </section>

      <button class="link-row" onClick={() => go({ screen: 'settings' })}>
        <span class="link-icon"><Icon name="people" /></span>
        <span class="link-text"><strong>Configuration</strong><span>{ready ? `${plural(config.people.length, 'person', 'people')} to assign` : 'Nobody added yet'}</span></span>
        <Icon name="chevron" size={18} />
      </button>

      <h2 class="section-title">Previous schedules</h2>
      {schedules.length ? (
        <ul class="history">
          {schedules.map((s) => (
            <li key={s.id}>
              <button class="history-open" onClick={() => go({ screen: 'flow', scheduleId: s.id })}>
                <Miniature schedule={s} />
                <span class="link-text"><strong>{periodName(s.days.map((d) => d.date))}</strong><span>{describe(s)}</span></span>
              </button>
              <button class="icon-button" aria-label={`Options for ${periodName(s.days.map((d) => d.date))}`} onClick={() => setMenu(s)}><Icon name="more" /></button>
            </li>
          ))}
        </ul>
      ) : <p class="empty">Schedules you make are kept here, so you can open, change or export them again.</p>}

      {menu && (
        <Sheet title={periodName(menu.days.map((d) => d.date))} note={describe(menu)} onClose={() => setMenu(null)}>
          <button class="button is-primary" onClick={() => go({ screen: 'flow', scheduleId: menu.id })}>Open</button>
          <button class="button is-danger" onClick={() => remove(menu)}><Icon name="trash" />Delete</button>
        </Sheet>
      )}
    </main>
  )
}
