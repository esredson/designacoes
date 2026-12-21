import { useEffect, useState } from 'preact/hooks'
import { emptyConfig, readCurrent } from '../domain/config'
import { migrateSchedules } from '../domain/migrate'
import { scheduleNames } from '../domain/names'
import type { Config, Schedule } from '../domain/types'
import { TEXTS, type Language, type Text } from './i18n'

/** Configuration and schedules live in the app's private storage on the phone, nowhere else. */
function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

interface State { config: Config; schedules: Schedule[]; language: Language }
let state: State = {
  config: readCurrent({ ...load('config', emptyConfig()) }),
  schedules: migrateSchedules(load('schedules', [])),
  language: load<Language>('language', 'en') === 'pt' ? 'pt' : 'en',
}
const markLanguage = () => { document.documentElement.lang = state.language === 'pt' ? 'pt-BR' : 'en' }
markLanguage()
const listeners = new Set<() => void>()

function update(next: Partial<State>) {
  state = { ...state, ...next }
  for (const key of Object.keys(next) as (keyof State)[]) {
    try { localStorage.setItem(key, JSON.stringify(state[key])) } catch (e) { console.error(e) }
  }
  listeners.forEach((l) => l())
}

export function useStore(): State {
  const [, refresh] = useState(0)
  useEffect(() => {
    const listener = () => refresh((n) => n + 1)
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, [])
  return state
}

export const getState = () => state
export const useText = (): Text => TEXTS[useStore().language]
export const setLanguage = (language: Language) => { update({ language }); markLanguage() }
export const setConfig = (config: Config) => update({ config })
export const setSchedules = (schedules: Schedule[]) => update({ schedules })

export function saveSchedule(schedule: Schedule) {
  const named = { ...schedule, names: { ...schedule.names, ...scheduleNames(state.config.people) } }
  const exists = state.schedules.some((s) => s.id === schedule.id)
  update({ schedules: exists ? state.schedules.map((s) => (s.id === schedule.id ? named : s)) : [named, ...state.schedules] })
}
