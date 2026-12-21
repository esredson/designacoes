export type AssignmentId = 'attendant' | 'microphone' | 'audioVideo'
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
  /** How many people each assignment takes at one meeting. */
  needed: Record<AssignmentId, number>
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
  /** One entry per person needed; null while a place is open. */
  assigned: Partial<Record<AssignmentId, (string | null)[]>>
  /** Set when there is no meeting on this date. The reason is printed. */
  noMeeting?: { reason: string }
}

/** Something the extraction could not make sense of. Worded by the interface, in its language. */
export type Problem =
  | { code: 'pdfNoText' | 'pdfNoDates' | 'pdfNoParts' | 'pdfFailed' | 'imageNoDates' | 'imageFailed' }
  | { code: 'imageDateMissing'; number: number }
  | { code: 'imageNotWeekend'; date: string }

export type SavedStage = 'check' | 'review' | 'export'

export interface Schedule {
  id: string
  createdAt: number
  stage: SavedStage
  /** False until the assignments have been generated at least once. */
  generated: boolean
  days: Day[]
  problems: Problem[]
  /** Names at the time of the last change, so old schedules survive people being removed. */
  names: Record<string, string>
}
