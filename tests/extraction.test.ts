import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findPerson, scheduleNames, similarity } from '../src/domain/names'
import { closestDate, periodName, printedDate, printedPeriod, printedWeekday } from '../src/domain/dates'
import { parseMidweek } from '../src/extraction/midweek'
import { readPdfText } from '../src/extraction/pdfText'
import { parseDate, parseWeekend, sectionsFromLines } from '../src/extraction/weekend'
import expected from './fixtures/midweek-expected.json'
import { people } from './people'

const today = '2026-12-21'
const open = async (name: string) => readPdfText(new Uint8Array(readFileSync(new URL(`./fixtures/${name}.pdf`, import.meta.url))))

describe('midweek PDF', () => {
  for (const [file, dates] of Object.entries(expected)) {
    it(`${file} gives what the Python extractor gave`, async () => {
      const { days, problems } = parseMidweek(await open(file), people, today)
      expect(problems).toEqual([])
      const got = Object.fromEntries(days.map((d) => [d.date, d.predefined.filter((e) => e.personId).map((e) => [e.role, e.personId])]))
      expect(got).toEqual(dates)
      expect(days[1].unlisted).toContain('Visitante Externo')
    })
  }
  it('copes with the quirks of real files', () => {
    const rows: [number, string][][] = [
      [[78, '02 de dezembro de 2026'], [372, 'Presidente:'], [456, 'Daniel Moreira']],
      [[78, 'EZEQUIEL 1-2'], [423, 'Oração Otávio Prado']],
      [[73, 'TESOUROS DA PALAVRA DE DEUS']],
      [[58, '1.'], [78, 'Acompanhe o passo do carro 10 min)'], [372, 'Marcos Teles']],
      [[73, 'FAÇA SEU MELHOR NO MINISTÉRIO']],
      // Mentions a Bible study, and the second name starts right after the first.
      [[58, '4.'], [78, 'Iniciando conversas (3 min) OF ESTUDO BÍBLICO'], [372, 'Visita Externa'], [450, 'Hugo Sales']],
      [[58, '6.'], [78, 'DISCURSO - Um tema'], [372, 'Caio MendesRenan Leal']],
      [[73, 'NOSSA VIDA CRISTÃ']],
      [[58, '7.'], [78, 'Necessidades locais (15 min)'], [372, 'Fábio Nunes']],
      [[58, '8.'], [78, 'Estudo bíblico de congregação (30 min)'], [372, 'Convidado Lima'], [456, 'Daniel Moreira']],
      [[78, 'Cântico 134 e oração'], [456, 'Otávio Prado']],
    ]
    const page = rows.flatMap((row, i) => row.map(([x0, text], n) => ({ text, x0, x1: Math.min(x0 + text.length * 5, (row[n + 1]?.[0] ?? 999) - 8), top: i * 20 })))
    const [day] = parseMidweek([page], people, today).days
    expect(day.date).toBe('2026-12-02')
    expect(day.unlisted).toEqual(['Visita Externa'])
    expect(day.predefined.map((e) => [e.role, e.personId])).toEqual([
      ['midweekChairman', 'daniel'], ['openingPrayer', 'otavio'], ['treasures', 'marcos'], ['spiritualGems', null], ['bibleReading', null],
      ['fieldMinistry', 'hugo'], ['fieldMinistry', 'renan'], ['fieldMinistry', 'caio'], ['livingAsChristians', 'fabio'],
      ['bibleStudy', null], ['bibleStudyReader', 'daniel'], ['finalPrayer', 'otavio'],
    ])
  })
  it('says so when there is nothing to read', () => {
    expect(parseMidweek([[]], people, today).problems[0]).toMatch(/no readable text/)
  })
})

describe('weekend image text', () => {
  const lines = ['Presidente: Daniel Moreira', 'Orador: Convidado Silva - Congregação Norte', 'Leitor de "A Sentinela: Fabio Nunes']
  it('reads roles, names and the recurring role', () => {
    const [day] = parseWeekend([{ dateText: '09/01', lines }], people, today).days
    expect(day.date).toBe('2027-01-09')
    expect(day.predefined.map((e) => [e.role, e.personId, e.readAs])).toEqual([
      ['weekendChairman', 'daniel', undefined],
      ['speaker', null, 'Convidado Silva'],
      ['watchtowerConductor', 'marcos', undefined],
      ['watchtowerReader', 'fabio', undefined],
    ])
  })
  it('copes with dates misread by the OCR', () => {
    for (const t of ['09/01', '09 / 01', '0901', '09101', '9 de janeiro', '09/01/27', '09-01-2027']) expect(parseDate(t, today)).toBe('2027-01-09')
  })
  it('works without coloured bars', () => {
    expect(sectionsFromLines(['Reunião', '09/01', ...lines, '16/01', ...lines], today).map((s) => s.lines.length)).toEqual([3, 3])
  })
})

describe('names and dates', () => {
  it('agrees with difflib', () => {
    expect(similarity('otavio pradda', 'otavio prado')).toBeCloseTo(0.88)
    expect(similarity('fabio nunes', 'caio nunes')).toBeCloseTo(0.8571428571428571)
  })
  it('matches the way the extractors did', () => {
    expect(findPerson('otavio prado', people)).toEqual({ personId: 'otavio', certain: true })
    expect(findPerson('Daniel', people)?.personId).toBe('daniel')
    expect(findPerson('Danel Moreira', people)).toEqual({ personId: 'daniel', certain: false })
    expect(findPerson('Moreira', people)).toBeNull()
  })
  it('tells apart people with the same first name', () => {
    const twins = [{ ...people[0] }, { ...people[1], name: 'Daniel Prado' }]
    expect(Object.values(scheduleNames(twins))).toEqual(['Daniel M.', 'Daniel P.'])
  })
  it('picks the year closest to today', () => {
    expect(closestDate(30, 12, today)).toBe('2026-12-30')
    expect(closestDate(6, 1, today)).toBe('2027-01-06')
    expect(closestDate(31, 2, today)).toBeNull()
  })
  it('names the period', () => {
    expect(periodName(['2027-01-06', '2027-01-30'])).toBe('January 2027')
    expect(periodName(['2026-12-30', '2027-01-06'])).toBe('December 2026 and January 2027')
  })
  it('prints dates in Portuguese', () => {
    expect(printedPeriod(['2027-01-06'])).toBe('Janeiro de 2027')
    expect(printedPeriod(['2027-01-30', '2027-02-03'])).toBe('Janeiro e fevereiro de 2027')
    expect(printedPeriod(['2026-12-30', '2027-01-06'])).toBe('Dezembro de 2026 e janeiro de 2027')
    expect([printedDate('2027-01-06'), printedWeekday('2027-01-06')]).toEqual(['06/01', 'Quarta'])
  })
})
