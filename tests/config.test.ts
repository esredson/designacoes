import { describe, expect, it } from 'vitest'
import { exportConfig, importConfig } from '../src/domain/config'
import { migrateSchedules } from '../src/domain/migrate'
import { ASSIGNMENTS, AVOIDABLE, PREDEFINED, PROHIBITED } from '../src/domain/definitions'
import { people } from './people'

describe('configuration', () => {
  it('survives an export and import', () => {
    const config = { title: 'T', subtitle: 'S', people, needed: { attendant: 2, microphone: 2, audioVideo: 1 } }
    expect(importConfig(exportConfig(config))).toEqual(config)
  })
  it('reads the config.json of the Python version', () => {
    const legacy = {
      geral: { titulo: 'Escala', subtitulo: 'Centro' },
      funcional: {
        pessoas: { ana: { nome: 'Ana Prado', peso: 0.2 }, beto: { nome: 'Beto Reis', nome_exibicao: 'Betinho' } },
        funcoes: { volante1: { pessoas: ['ana'] }, volante2: { pessoas: ['ana', 'beto'] }, audio_video: { pessoas: ['beto'] } },
        tipos_designacoes_predefinidas: { sentinela: { nome: 'x', pessoa: 'beto' } },
      },
    }
    expect(importConfig(JSON.stringify(legacy))).toEqual({
      title: 'Escala', subtitle: 'Centro', needed: { attendant: 1, microphone: 2, audioVideo: 1 },
      people: [
        { id: 'ana', name: 'Ana Prado', assignments: ['microphone'], frequency: 0.25, recurring: [] },
        { id: 'beto', name: 'Beto Reis', scheduleName: 'Betinho', assignments: ['microphone', 'audioVideo'], frequency: 1, recurring: ['watchtowerConductor'] },
      ],
    })
  })
  it('explains files it cannot use', () => {
    expect(() => importConfig('nope')).toThrow('notJson')
    expect(() => importConfig('{"a":1}')).toThrow('notConfig')
  })
})

describe('data saved by version 1.0', () => {
  it('turns the two microphone assignments into one role with two places', () => {
    const config = importConfig(JSON.stringify({ format: 'smart-assignments/config', version: 1, title: 'T', subtitle: '', people: [
      { id: 'a', name: 'Ana Prado', assignments: ['attendant', 'microphone1', 'microphone2'], frequency: 1, recurring: [] },
      { id: 'b', name: 'Beto Reis', assignments: ['microphone2'], frequency: 1, recurring: [] },
    ] }))
    expect(config.people.map((p) => p.assignments)).toEqual([['attendant', 'microphone'], ['microphone']])
    expect(config.needed.microphone).toBe(2)
  })
  it('keeps the schedules, and leaves current ones alone', () => {
    const day = { id: 'd', date: '2027-01-06', meeting: 'midweek', predefined: [], unlisted: [], assigned: { attendant: 'a', microphone1: 'b', microphone2: null, audioVideo: 'c' } }
    const once = migrateSchedules([{ id: 's', createdAt: 0, stage: 'export', generated: true, problems: ['Old text'], names: {}, days: [day, { ...day, assigned: {} }] }])
    expect(once[0].days.map((d) => d.assigned)).toEqual([{ attendant: ['a'], microphone: ['b', null], audioVideo: ['c'] }, {}])
    expect(once[0].problems).toEqual([])
    expect(migrateSchedules(once)).toEqual(once)
  })
})

describe('fixed definitions', () => {
  it('only mention roles that exist, and never both ways', () => {
    const roles = PREDEFINED.map((r) => r.id), assignments = ASSIGNMENTS.map((a) => a.id)
    for (const [role, list] of [...Object.entries(PROHIBITED), ...Object.entries(AVOIDABLE)]) {
      expect(roles).toContain(role)
      for (const a of list) expect(assignments).toContain(a)
    }
    expect(Object.keys(AVOIDABLE).sort()).toEqual(['fieldMinistry', 'finalPrayer'])
    for (const role of Object.keys(AVOIDABLE)) expect(PROHIBITED).not.toHaveProperty(role)
  })
})
