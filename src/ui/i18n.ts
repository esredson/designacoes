import type { ImportError } from '../domain/config'
import { PRINTED } from '../domain/definitions'
import { pad, parseIso, printedPeriod, weekdayIndex } from '../domain/dates'
import type { Problem } from '../domain/types'

export type Language = 'en' | 'pt'
export const LANGUAGES: { id: Language; name: string }[] = [{ id: 'en', name: 'English' }, { id: 'pt', name: 'Português' }]

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const EN_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function englishPeriod(dates: string[]): string {
  const keys = [...new Set(dates.map((d) => d.slice(0, 7)))].sort()
  if (!keys.length) return 'No dates'
  const month = (k: string) => EN_MONTHS[Number(k.slice(5)) - 1]
  const first = keys[0], last = keys[keys.length - 1]
  const end = `${month(last)} ${last.slice(0, 4)}`
  if (first === last) return end
  const start = first.slice(0, 4) === last.slice(0, 4) ? month(first) : `${month(first)} ${first.slice(0, 4)}`
  return `${start} ${keys.length === 2 ? 'and' : 'to'} ${end}`
}

/** The interface only. Role names and the printed schedule are data and stay in Portuguese. */
const en = {
  language: 'Language',
  weekday: (iso: string) => EN_WEEKDAYS[weekdayIndex(iso)],
  weekdays: EN_WEEKDAYS.map((d) => d.slice(0, 3)),
  monthYear: (y: number, m: number) => `${EN_MONTHS[m - 1]} ${y}`,
  dayMonth: (iso: string) => `${parseIso(iso).d} ${EN_MONTHS[parseIso(iso).m - 1].slice(0, 3)}`,
  shortDate: (iso: string) => `${EN_WEEKDAYS[weekdayIndex(iso)].slice(0, 3)} ${parseIso(iso).d} ${EN_MONTHS[parseIso(iso).m - 1].slice(0, 3)}`,
  period: englishPeriod,

  back: 'Back', close: 'Close', closeFlow: 'Close and go to the start', cancel: 'Cancel', done: 'Done', undo: 'Undo', next: 'Next', save: 'Save',
  change: (label: string, value: string) => `${label}: ${value}. Change`,

  homeReadyTitle: 'Plan the next meetings',
  homeReadyText: 'Attach the midweek PDF and the weekend image. The dates and the roles already given come from them.',
  newSchedule: 'New schedule',
  homeEmptyTitle: 'Start with your people',
  homeEmptyText: 'Add who can be assigned, or import a configuration you already have.',
  setUpPeople: 'Set up people',
  configuration: 'Configuration',
  peopleToAssign: (n: number) => `${plural(n, 'person', 'people')} to assign`,
  nobodyAdded: 'Nobody added yet',
  previousSchedules: 'Previous schedules',
  previousEmpty: 'Schedules you make are kept here, so you can open, change or export them again.',
  optionsFor: (name: string) => `Options for ${name}`,
  stoppedAt: (step: number, name: string) => `Stopped at step ${step}, ${name.toLowerCase()}`,
  fromTo: (a: string, b: string, n: number) => `${a} to ${b}, ${plural(n, 'meeting', 'meetings')}`,
  noMeetings: 'No meetings',
  open: 'Open', delete: 'Delete', scheduleDeleted: 'Schedule deleted',

  people: 'People', addPerson: 'Add person', newPerson: 'New person',
  noAssignments: 'No assignments yet', allAssignments: 'All assignments',
  fullName: 'Full name', fullNameHint: 'As printed in the files',
  scheduleName: 'Name on the schedule', firstName: 'First name',
  canDo: 'Can be assigned to', howOften: 'How often',
  recurringRole: 'Recurring role', none: 'None',
  recurringNote: 'Filled in for this person at every meeting where the files name nobody.',
  nowHeldBy: (name: string) => `Now ${name}`,
  deletePerson: 'Delete person', personDeleted: (name: string) => `${name} deleted`,
  peopleEmpty: 'Add each person who can be assigned, or import a configuration below.',
  uncovered: (roles: string) => `Not enough people for ${roles} yet.`,
  perMeeting: 'People per meeting', perMeetingHint: 'How many people each assignment takes at one meeting.',
  fewer: (role: string) => `Fewer people for ${role}`, more: (role: string) => `More people for ${role}`,
  heading: 'Printed heading', title: 'Title', congregation: 'Congregation', optional: 'Optional',
  importExport: 'Import and export',
  importExportHint: 'Keep a copy, or move your configuration to another phone. The config.json of the earlier version works too.',
  import: 'Import', export: 'Export', exported: 'Configuration exported', imported: 'Configuration imported',
  importTitle: 'Import this configuration?',
  importNote: (incoming: number, current: number) => `It has ${plural(incoming, 'person', 'people')}${current ? ` and replaces the ${current} you have now` : ''}.`,
  importFailed: 'Nothing was imported', chooseAnother: 'Choose another file',
  importErrors: {
    notJson: 'This file is not valid JSON.',
    notConfig: 'This file is not a Smart Assignments configuration.',
    noPeople: 'This configuration has no people in it.',
    unreadable: 'This file could not be read.',
  },

  stages: ['Attach the files', 'Read the files', 'Check the extraction', 'Generate the assignments', 'Review the assignments', 'Export to PDF'],
  stagesShort: ['Attach', 'Extract', 'Check', 'Generate', 'Review', 'Export'],
  step: (n: number, name: string) => `Step ${n}, ${name}`,

  attachLead: 'The dates come from these files. Attach both, or just the one you have.',
  midweekMeeting: 'Midweek meeting', weekendMeeting: 'Weekend meeting',
  attachPdf: 'Attach the PDF', attachImage: 'Attach the image, PNG or JPG', removeFile: (name: string) => `Remove ${name}`,
  midweekFile: 'Midweek PDF', weekendFile: 'Weekend image',
  waiting: 'Waiting', reading: 'Reading', read: 'Read', meetingOf: (n: number, total: number) => `Meeting ${n} of ${total}`,
  readHere: 'Everything is read on this phone. Nothing is sent anywhere.',
  nothingFound: 'No meetings were found', enterByHand: 'Enter by hand', changeFiles: 'Change files',

  closerLook: 'Take a closer look',
  checkLead: 'These are the meetings and roles found in the files. Tap a date or a name to change it.',
  checkEmpty: 'No meetings yet. Add the dates by hand, or go back and attach other files.',
  midweek: 'midweek', weekend: 'weekend', noMeeting: 'No meeting',
  nobody: 'Nobody', notInPeople: 'Not in your people', removedPerson: 'Removed person',
  readAs: (name: string) => `Read as “${name}”`, fileSays: (name: string) => `The file says “${name}”`,
  alsoRead: (names: string) => `Also read, but not in your people: ${names}`,
  addRole: 'Add a role', removeRole: 'Remove this role', unavailableNote: 'Keeps a person free of assignments that day',
  addDate: 'Add a date', changeDate: 'Change the date', removeDate: 'Remove this date', dateRemoved: (date: string) => `${date} removed`,
  previousMonth: 'Previous month', nextMonth: 'Next month', isThereMeeting: 'On this date', meeting: 'Meeting',
  reason: 'Reason', reasonHint: 'Assembleia, visita…', reasonNote: 'Printed on the schedule in place of the names.',
  generate: 'Generate assignments',

  phaseStart: 'Looking at who is free each day', phaseReady: 'Everyone’s other roles are accounted for',
  phaseBalancing: (run: number, runs: number) => `Balancing the load, attempt ${run} of ${runs}`, phaseDone: 'Done',

  reviewLead: 'Tap a name or a date to change it.',
  date: 'Date',
  openTitle: (n: number) => (n === 1 ? 'One assignment is still open' : `${n} assignments are still open`),
  openText: 'Nobody was available without a prohibited overlap.',
  prohibitedTitle: 'Prohibited overlap',
  avoidableTitle: 'Two roles on the same day', avoidableText: 'Nobody else was free. Marked with an asterisk here and in the PDF.',
  hasRole: (roles: string, where: string) => `has ${roles} on ${where}`, alsoHasRole: (roles: string, where: string) => `also has ${roles} on ${where}`,
  notSetUp: (role: string) => `Not set up for ${role}`, has: (roles: string) => `Has ${roles}`, alsoHas: (roles: string) => `Also has ${roles}`,
  trades: (role: string) => `Trades places with ${role}`, leavesOpen: (role: string) => `Leaves ${role} open`,
  countNote: (date: string) => `${date}. The number is how many assignments each person has in this schedule.`,
  tryAgain: 'Try again',

  exportLead: 'This is the page you will get. It is made fresh each time and not kept in the app.',
  previewFailed: 'The preview could not be drawn.', previewLabel: 'Preview of the PDF',
  finish: 'Finish', savePdf: 'Save PDF', pdfSaved: 'PDF saved',

  readAgainTitle: 'Read the files again?', readAgainText: 'This replaces the meetings and the assignments you have now.', readAgain: 'Read again', keepMine: 'Keep what I have',
  generateAgainTitle: 'Generate again?', generateAgainText: 'A new set of assignments replaces the current one, including changes made by hand.', generateAgain: 'Generate again', keepCurrent: 'Keep the current ones',

  problems: {
    pdfNoText: 'The PDF has no readable text. It may be a scanned picture.',
    pdfNoDates: 'No dates were found in the PDF.',
    pdfNoParts: 'The PDF has dates, but none of the expected meeting parts.',
    pdfFailed: 'The PDF could not be opened. Check that it is the right file and has no password.',
    imageNoDates: 'No dates were found in the image.',
    imageFailed: 'The image could not be read. Try a sharper copy as PNG or JPG.',
    imageDateMissing: (n: number) => `Meeting ${n} in the image has no readable date, so it was left out.`,
    imageNotWeekend: (date: string) => `A date read from the image, ${date}, is not on a weekend. Check it.`,
  },
}
export type Text = typeof en

const PT_LONG_WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
const ptShort = (iso: string) => PRINTED.weekdays[weekdayIndex(iso)].slice(0, 3).toLowerCase()
const ptDayMonth = (iso: string) => `${pad(parseIso(iso).d)}/${pad(parseIso(iso).m)}`

const pt: Text = {
  language: 'Idioma',
  weekday: (iso) => PT_LONG_WEEKDAYS[weekdayIndex(iso)],
  weekdays: PRINTED.weekdays.map((d) => d.slice(0, 3)),
  monthYear: (y, m) => `${PRINTED.months[m - 1]} de ${y}`,
  dayMonth: ptDayMonth,
  shortDate: (iso) => `${ptShort(iso)} ${ptDayMonth(iso)}`,
  period: (dates) => printedPeriod(dates) || 'Sem datas',

  back: 'Voltar', close: 'Fechar', closeFlow: 'Fechar e ir para o início', cancel: 'Cancelar', done: 'Pronto', undo: 'Desfazer', next: 'Avançar', save: 'Salvar',
  change: (label, value) => `${label}: ${value}. Alterar`,

  homeReadyTitle: 'Planeje as próximas reuniões',
  homeReadyText: 'Anexe o PDF do meio de semana e a imagem do fim de semana. As datas e as designações já feitas vêm deles.',
  newSchedule: 'Nova programação',
  homeEmptyTitle: 'Comece pelas pessoas',
  homeEmptyText: 'Adicione quem pode ser designado ou importe uma configuração que você já tem.',
  setUpPeople: 'Cadastrar pessoas',
  configuration: 'Configuração',
  peopleToAssign: (n) => `${plural(n, 'pessoa', 'pessoas')} para designar`,
  nobodyAdded: 'Ninguém cadastrado ainda',
  previousSchedules: 'Programações anteriores',
  previousEmpty: 'As programações que você fizer ficam aqui, para abrir, alterar ou exportar de novo.',
  optionsFor: (name) => `Opções de ${name}`,
  stoppedAt: (step, name) => `Parou na etapa ${step}, ${name.toLowerCase()}`,
  fromTo: (a, b, n) => `${a} a ${b}, ${plural(n, 'reunião', 'reuniões')}`,
  noMeetings: 'Nenhuma reunião',
  open: 'Abrir', delete: 'Excluir', scheduleDeleted: 'Programação excluída',

  people: 'Pessoas', addPerson: 'Adicionar', newPerson: 'Nova pessoa',
  noAssignments: 'Sem designações ainda', allAssignments: 'Todas as designações',
  fullName: 'Nome completo', fullNameHint: 'Como aparece nos arquivos',
  scheduleName: 'Nome na programação', firstName: 'Primeiro nome',
  canDo: 'Pode ser designado para', howOften: 'Frequência',
  recurringRole: 'Designação fixa', none: 'Nenhuma',
  recurringNote: 'Preenchida com esta pessoa em toda reunião em que os arquivos não tragam ninguém.',
  nowHeldBy: (name) => `Hoje é de ${name}`,
  deletePerson: 'Excluir pessoa', personDeleted: (name) => `${name}: pessoa excluída`,
  peopleEmpty: 'Adicione cada pessoa que pode ser designada ou importe uma configuração abaixo.',
  uncovered: (roles) => `Ainda faltam pessoas para ${roles}.`,
  perMeeting: 'Pessoas por reunião', perMeetingHint: 'Quantas pessoas cada designação precisa em uma reunião.',
  fewer: (role) => `Menos pessoas para ${role}`, more: (role) => `Mais pessoas para ${role}`,
  heading: 'Cabeçalho impresso', title: 'Título', congregation: 'Congregação', optional: 'Opcional',
  importExport: 'Importar e exportar',
  importExportHint: 'Guarde uma cópia ou leve sua configuração para outro celular. O config.json da versão anterior também funciona.',
  import: 'Importar', export: 'Exportar', exported: 'Configuração exportada', imported: 'Configuração importada',
  importTitle: 'Importar esta configuração?',
  importNote: (incoming, current) => `Ela tem ${plural(incoming, 'pessoa', 'pessoas')}${current ? ` e substitui o cadastro atual, com ${current}` : ''}.`,
  importFailed: 'Nada foi importado', chooseAnother: 'Escolher outro arquivo',
  importErrors: {
    notJson: 'Este arquivo não é um JSON válido.',
    notConfig: 'Este arquivo não é uma configuração do Smart Assignments.',
    noPeople: 'Esta configuração não tem nenhuma pessoa.',
    unreadable: 'Não foi possível ler este arquivo.',
  },

  stages: ['Anexar os arquivos', 'Ler os arquivos', 'Conferir a extração', 'Gerar as designações', 'Revisar as designações', 'Exportar para PDF'],
  stagesShort: ['Anexar', 'Extrair', 'Conferir', 'Gerar', 'Revisar', 'Exportar'],
  step: (n, name) => `Etapa ${n}, ${name}`,

  attachLead: 'As datas vêm destes arquivos. Anexe os dois ou só o que você tiver.',
  midweekMeeting: 'Meio de semana', weekendMeeting: 'Fim de semana',
  attachPdf: 'Anexe o PDF', attachImage: 'Anexe a imagem, PNG ou JPG', removeFile: (name) => `Remover ${name}`,
  midweekFile: 'PDF do meio de semana', weekendFile: 'Imagem do fim de semana',
  waiting: 'Aguardando', reading: 'Lendo', read: 'Lido', meetingOf: (n, total) => `Reunião ${n} de ${total}`,
  readHere: 'Tudo é lido neste celular. Nada é enviado para fora.',
  nothingFound: 'Nenhuma reunião foi encontrada', enterByHand: 'Preencher à mão', changeFiles: 'Trocar arquivos',

  closerLook: 'Confira com atenção',
  checkLead: 'Estas são as reuniões e designações encontradas nos arquivos. Toque em uma data ou em um nome para alterar.',
  checkEmpty: 'Nenhuma reunião ainda. Adicione as datas à mão ou volte e anexe outros arquivos.',
  midweek: 'meio de semana', weekend: 'fim de semana', noMeeting: 'Sem reunião',
  nobody: 'Ninguém', notInPeople: 'Fora do cadastro', removedPerson: 'Pessoa excluída',
  readAs: (name) => `Lido como “${name}”`, fileSays: (name) => `No arquivo está “${name}”`,
  alsoRead: (names) => `Também lidos, mas fora do cadastro: ${names}`,
  addRole: 'Adicionar designação', removeRole: 'Remover esta designação', unavailableNote: 'Deixa a pessoa sem designações nesse dia',
  addDate: 'Adicionar data', changeDate: 'Alterar a data', removeDate: 'Remover esta data', dateRemoved: (date) => `${date}: data removida`,
  previousMonth: 'Mês anterior', nextMonth: 'Próximo mês', isThereMeeting: 'Nesta data', meeting: 'Com reunião',
  reason: 'Motivo', reasonHint: 'Assembleia, visita…', reasonNote: 'Impresso na programação no lugar dos nomes.',
  generate: 'Gerar designações',

  phaseStart: 'Vendo quem está livre em cada dia', phaseReady: 'As outras designações foram consideradas',
  phaseBalancing: (run, runs) => `Equilibrando, tentativa ${run} de ${runs}`, phaseDone: 'Pronto',

  reviewLead: 'Toque em um nome ou em uma data para alterar.',
  date: 'Data',
  openTitle: (n) => (n === 1 ? 'Uma designação ainda está vaga' : `${n} designações ainda estão vagas`),
  openText: 'Ninguém estava disponível sem uma colisão proibida.',
  prohibitedTitle: 'Colisão proibida',
  avoidableTitle: 'Duas designações no mesmo dia', avoidableText: 'Não havia mais ninguém livre. Marcadas com asterisco aqui e no PDF.',
  hasRole: (roles, where) => `tem ${roles} em ${where}`, alsoHasRole: (roles, where) => `também tem ${roles} em ${where}`,
  notSetUp: (role) => `Não cadastrado para ${role}`, has: (roles) => `Tem ${roles}`, alsoHas: (roles) => `Também tem ${roles}`,
  trades: (role) => `Troca de lugar com ${role}`, leavesOpen: (role) => `Deixa ${role} em aberto`,
  countNote: (date) => `${date}. O número mostra quantas designações cada pessoa tem nesta programação.`,
  tryAgain: 'Refazer',

  exportLead: 'Esta é a página que você vai receber. Ela é feita na hora e não fica guardada no app.',
  previewFailed: 'Não foi possível mostrar a prévia.', previewLabel: 'Prévia do PDF',
  finish: 'Concluir', savePdf: 'Salvar PDF', pdfSaved: 'PDF salvo',

  readAgainTitle: 'Ler os arquivos de novo?', readAgainText: 'Isso substitui as reuniões e as designações atuais.', readAgain: 'Ler de novo', keepMine: 'Manter o que tenho',
  generateAgainTitle: 'Gerar de novo?', generateAgainText: 'Novas designações substituem as atuais, inclusive as alterações feitas à mão.', generateAgain: 'Gerar de novo', keepCurrent: 'Manter as atuais',

  problems: {
    pdfNoText: 'O PDF não tem texto legível. Talvez seja uma imagem digitalizada.',
    pdfNoDates: 'Nenhuma data foi encontrada no PDF.',
    pdfNoParts: 'O PDF tem datas, mas nenhuma das partes esperadas da reunião.',
    pdfFailed: 'Não foi possível abrir o PDF. Veja se é o arquivo certo e se não tem senha.',
    imageNoDates: 'Nenhuma data foi encontrada na imagem.',
    imageFailed: 'Não foi possível ler a imagem. Tente uma cópia mais nítida, em PNG ou JPG.',
    imageDateMissing: (n) => `A reunião ${n} da imagem não tem data legível e ficou de fora.`,
    imageNotWeekend: (date) => `Uma data lida na imagem, ${date}, não cai no fim de semana. Confira.`,
  },
}

export const TEXTS: Record<Language, Text> = { en, pt }

export function problemText(t: Text, p: Problem): string {
  if (p.code === 'imageDateMissing') return t.problems.imageDateMissing(p.number)
  if (p.code === 'imageNotWeekend') return t.problems.imageNotWeekend(t.shortDate(p.date))
  return t.problems[p.code]
}
export type ImportFailure = ImportError['code'] | 'unreadable'
