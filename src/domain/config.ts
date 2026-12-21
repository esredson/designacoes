import { ASSIGNMENTS, FREQUENCIES, PREDEFINED, PRINTED } from './definitions'
import { newId } from './ids'
import type { AssignmentId, Config, Person, PredefinedId } from './types'

export const emptyConfig = (): Config => ({ title: PRINTED.defaultTitle, subtitle: '', people: [] })

const FORMAT = 'smart-assignments/config'

export const exportConfig = (config: Config) =>
  JSON.stringify({ format: FORMAT, version: 1, ...config, people: config.people.filter((p) => p.name.trim()) }, null, 2)

export class ImportError extends Error {}

const nearestFrequency = (value: unknown) => {
  const n = typeof value === 'number' && value > 0 ? value : 1
  return FREQUENCIES.reduce((a, b) => (Math.abs(b.value - n) < Math.abs(a.value - n) ? b : a)).value
}
const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})
const text = (v: unknown) => (typeof v === 'string' ? v : '')

/** Reads a configuration exported by this app, or the config.json of the Python version. */
export function importConfig(json: string): Config {
  let raw: Record<string, unknown>
  try { raw = record(JSON.parse(json.replace(/^\uFEFF/, ''))) } catch { throw new ImportError('This file is not valid JSON.') }
  const config = raw.format === FORMAT ? readCurrent(raw) : raw.funcional ? readLegacy(raw) : null
  if (!config) throw new ImportError('This file is not a Smart Assignments configuration.')
  if (!config.people.length) throw new ImportError('This configuration has no people in it.')
  return config
}

function readCurrent(raw: Record<string, unknown>): Config {
  const assignments = new Set(ASSIGNMENTS.map((a) => a.id))
  const predefined = new Set(PREDEFINED.map((p) => p.id))
  const seen = new Set<string>()
  const people = (Array.isArray(raw.people) ? raw.people : []).map(record).filter((p) => text(p.name).trim()).map((p): Person => {
    let id = text(p.id) || newId()
    if (seen.has(id)) id = newId()
    seen.add(id)
    return {
      id,
      name: text(p.name).trim(),
      ...(text(p.scheduleName).trim() ? { scheduleName: text(p.scheduleName).trim() } : {}),
      assignments: (Array.isArray(p.assignments) ? p.assignments : []).filter((a): a is AssignmentId => assignments.has(a)),
      frequency: nearestFrequency(p.frequency),
      recurring: (Array.isArray(p.recurring) ? p.recurring : []).filter((r): r is PredefinedId => predefined.has(r)),
    }
  })
  return { title: text(raw.title), subtitle: text(raw.subtitle), people }
}

function readLegacy(raw: Record<string, unknown>): Config {
  const functional = record(raw.funcional)
  const general = record(raw.geral)
  const roles = record(functional.funcoes)
  const types = record(functional.tipos_designacoes_predefinidas)
  const people = Object.entries(record(functional.pessoas)).map(([id, value]): Person => {
    const p = record(value)
    const alias = text(p.nome_exibicao).trim()
    return {
      id,
      name: text(p.nome).trim() || id,
      ...(alias ? { scheduleName: alias } : {}),
      assignments: ASSIGNMENTS.filter((a) => {
        const list = record(roles[a.legacyId]).pessoas
        return Array.isArray(list) && list.includes(id)
      }).map((a) => a.id),
      frequency: nearestFrequency(p.peso),
      recurring: PREDEFINED.filter((r) => record(types[r.legacyId]).pessoa === id).map((r) => r.id),
    }
  })
  return { title: text(general.titulo), subtitle: text(general.subtitulo), people }
}
