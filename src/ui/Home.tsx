import { useState } from 'preact/hooks'
import { ASSIGNMENTS } from '../domain/definitions'
import { meetingsOf } from '../domain/slots'
import type { Schedule } from '../domain/types'
import type { Route } from './App'
import { Icon } from './icons'
import { Sheet, toast } from './kit'
import type { Text } from './i18n'
import { LanguageButton } from './Language'
import { getState, setSchedules, useStore, useText } from './store'

function describe(t: Text, s: Schedule) {
  if (s.stage !== 'export') return s.stage === 'check' ? t.stoppedAt(3, t.stages[2]) : t.stoppedAt(5, t.stages[4])
  const meetings = meetingsOf(s.days)
  return meetings.length ? t.fromTo(t.shortDate(meetings[0].date), t.shortDate(meetings[meetings.length - 1].date), meetings.length) : t.noMeetings
}

/** The schedule in miniature: one row per meeting, one mark per assignment. */
const Miniature = ({ schedule }: { schedule: Schedule }) => (
  <span class="miniature" aria-hidden="true">
    {schedule.days.slice(0, 9).map((d) => (
      <span key={d.id}>{ASSIGNMENTS.map((a) => <i key={a.id} class={d.assigned[a.id]?.some(Boolean) ? d.meeting : ''} />)}</span>
    ))}
  </span>
)

export function Home({ go }: { go: (route: Route) => void }) {
  const { config, schedules } = useStore()
  const t = useText()
  const [menu, setMenu] = useState<Schedule | null>(null)
  const period = (s: Schedule) => t.period(s.days.map((d) => d.date))
  const ready = config.people.length > 0

  const remove = (schedule: Schedule) => {
    const before = getState().schedules
    setSchedules(before.filter((s) => s.id !== schedule.id))
    setMenu(null)
    toast(t.scheduleDeleted, () => setSchedules(before))
  }

  return (
    <main class="screen">
      <header class="home-head">
        <h1 class="app-name">Smart<br />Assignments</h1>
        <LanguageButton />
      </header>

      <section class="hero">
        <div class="hero-grid" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} />)}</div>
        {ready ? (
          <>
            <h2>{t.homeReadyTitle}</h2>
            <p>{t.homeReadyText}</p>
            <button class="button is-light" onClick={() => go({ screen: 'flow' })}><Icon name="plus" />{t.newSchedule}</button>
          </>
        ) : (
          <>
            <h2>{t.homeEmptyTitle}</h2>
            <p>{t.homeEmptyText}</p>
            <button class="button is-light" onClick={() => go({ screen: 'settings' })}><Icon name="people" />{t.setUpPeople}</button>
          </>
        )}
      </section>

      <button class="link-row" onClick={() => go({ screen: 'settings' })}>
        <span class="link-icon"><Icon name="people" /></span>
        <span class="link-text"><strong>{t.configuration}</strong><span>{ready ? t.peopleToAssign(config.people.length) : t.nobodyAdded}</span></span>
        <Icon name="chevron" size={18} />
      </button>

      <h2 class="section-title">{t.previousSchedules}</h2>
      {schedules.length ? (
        <ul class="history">
          {schedules.map((s) => (
            <li key={s.id}>
              <button class="history-open" onClick={() => go({ screen: 'flow', scheduleId: s.id })}>
                <Miniature schedule={s} />
                <span class="link-text"><strong>{period(s)}</strong><span>{describe(t, s)}</span></span>
              </button>
              <button class="icon-button" aria-label={t.optionsFor(period(s))} onClick={() => setMenu(s)}><Icon name="more" /></button>
            </li>
          ))}
        </ul>
      ) : <p class="empty">{t.previousEmpty}</p>}

      {menu && (
        <Sheet title={period(menu)} note={describe(t, menu)} onClose={() => setMenu(null)}>
          <button class="button is-primary" onClick={() => go({ screen: 'flow', scheduleId: menu.id })}>{t.open}</button>
          <button class="button is-danger" onClick={() => remove(menu)}><Icon name="trash" />{t.delete}</button>
        </Sheet>
      )}
    </main>
  )
}
