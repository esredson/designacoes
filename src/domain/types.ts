export type AssignmentId = 'attendant' | 'microphone1' | 'microphone2' | 'audioVideo'
export type PredefinedId =
  | 'midweekChairman' | 'openingPrayer' | 'treasures' | 'spiritualGems' | 'bibleReading'
  | 'fieldMinistry' | 'livingAsChristians' | 'bibleStudy' | 'bibleStudyReader' | 'finalPrayer'
  | 'weekendChairman' | 'speaker' | 'watchtowerConductor' | 'watchtowerReader' | 'unavailable'
export type Meeting = 'midweek' | 'weekend'

export interface Person {
  id: string
  name: string
  /** Name printed on the schedule. Falls back to the first name. */
  scheduleName?: string
  assignments: AssignmentId[]
  frequency: number
  recurring: PredefinedId[]
}

export interface Config {
  title: string
  subtitle: string
  people: Person[]
}

/** One person holding one predefined role on one day. */
export interface PredefinedEntry {
  id: string
  role: PredefinedId
  personId: string | null
  /** The name as printed in the attached file, kept when it needs a second look. */
  readAs?: string
}

export interface Day {
  id: string
  /** ISO date, yyyy-mm-dd */
  date: string
  meeting: Meeting
  predefined: PredefinedEntry[]
  /** Names read from the file that match nobody in the configuration. */
  unlisted: string[]
  assigned: Partial<Record<AssignmentId, string | null>>
}

export type SavedStage = 'check' | 'review' | 'export'

export interface Schedule {
  id: string
  createdAt: number
  stage: SavedStage
  /** False until the assignments have been generated at least once. */
  generated: boolean
  days: Day[]
  /** Things the extraction could not make sense of. */
  problems: string[]
  /** Names at the time of the last change, so old schedules survive people being removed. */
  names: Record<string, string>
}
