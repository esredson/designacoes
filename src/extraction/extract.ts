import type { Day, Person } from '../domain/types'
import { parseMidweek } from './midweek'
import type { ExtractionResult } from './result'
import { parseWeekend, sectionsFromLines } from './weekend'

export interface ExtractionProgress { source: 'midweek' | 'weekend'; done: number; total: number }

/** Runs the reader of each attached file. One failing does not lose what the other found. */
export async function extract(
  files: { midweek?: File; weekend?: File }, people: Person[], today: string, onProgress: (p: ExtractionProgress) => void,
): Promise<ExtractionResult> {
  const days: Day[] = []
  const problems: string[] = []
  const collect = async (source: 'midweek' | 'weekend', failure: string, read: () => Promise<ExtractionResult>) => {
    onProgress({ source, done: 0, total: 1 })
    try {
      const result = await read()
      days.push(...result.days)
      problems.push(...result.problems)
    } catch (error) {
      console.error(error)
      problems.push(failure)
    }
    onProgress({ source, done: 1, total: 1 })
  }

  const { midweek, weekend } = files
  if (midweek) await collect('midweek', 'The PDF could not be opened. Check that it is the right file and has no password.', async () => {
    const { readPdfText } = await import('./pdfText')
    return parseMidweek(await readPdfText(new Uint8Array(await midweek.arrayBuffer())), people, today)
  })
  if (weekend) await collect('weekend', 'The image could not be read. Try a sharper copy as PNG or JPG.', async () => {
    const { readImage } = await import('./ocr')
    const { sections, lines } = await readImage(weekend, (done, total) => onProgress({ source: 'weekend', done, total }))
    return parseWeekend(lines ? sectionsFromLines(lines, today) : sections, people, today)
  })
  return { days: days.sort((a, b) => a.date.localeCompare(b.date)), problems }
}
