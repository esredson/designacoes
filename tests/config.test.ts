import { describe, expect, it } from 'vitest'
import { exportConfig, importConfig } from '../src/domain/config'
import { ASSIGNMENTS, AVOIDABLE, PREDEFINED, PROHIBITED } from '../src/domain/definitions'
import { people } from './people'

describe('configuration', () => {
  it('survives an export and import', () => {
    const config = { title: 'T', subtitle: 'S', people }
    expect(importConfig(exportConfig(config))).toEqual(config)
  })
  it('reads the config.json of the Python version', () => {
    const legacy = {
      geral: { titulo: 'Escala', subtitulo: 'Centro' },
      funcional: {
        pessoas: { ana: { nome: 'Ana Prado', peso: 0.2 }, beto: { nome: 'Beto Reis', nome_exibicao: 'Betinho' } },
        funcoes: { volante1: { pessoas: ['ana', 'beto'] }, audio_video: { pessoas: ['beto'] } },
        tipos_designacoes_predefinidas: { sentinela: { nome: 'x', pessoa: 'beto' } },
      },
    }
    expect(importConfig(JSON.stringify(legacy))).toEqual({
      title: 'Escala', subtitle: 'Centro',
      people: [
        { id: 'ana', name: 'Ana Prado', assignments: ['microphone1'], frequency: 0.25, recurring: [] },
        { id: 'beto', name: 'Beto Reis', scheduleName: 'Betinho', assignments: ['microphone1', 'audioVideo'], frequency: 1, recurring: ['watchtowerConductor'] },
      ],
    })
  })
  it('explains files it cannot use', () => {
    expect(() => importConfig('nope')).toThrow(/not valid JSON/)
    expect(() => importConfig('{"a":1}')).toThrow(/not a Smart Assignments/)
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
