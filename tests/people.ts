import type { AssignmentId, Person, PredefinedId } from '../src/domain/types'

/** Every name in the tests is made up. */
const all: AssignmentId[] = ['attendant', 'microphone', 'audioVideo']
const person = (id: string, name: string, assignments = all, extra: Partial<Person> = {}): Person =>
  ({ id, name, assignments: [...assignments], frequency: 1, recurring: [] as PredefinedId[], ...extra })

export const people: Person[] = [
  person('daniel', 'Daniel Moreira'),
  person('otavio', 'Otávio Prado', ['microphone']),
  person('marcos', 'Marcos Teles', all, { recurring: ['watchtowerConductor'] }),
  person('fabio', 'Fábio Nunes'),
  person('renan', 'Renan Leal', ['attendant', 'microphone']),
  person('caio', 'Caio Mendes'),
  person('hugo', 'Hugo Sales', all, { frequency: 0.5 }),
]
