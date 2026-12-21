import { createWorker, OEM, PSM, type Worker } from 'tesseract.js'
import { findBlueBars, type Box } from './bars'
import type { Section } from './weekend'

const asset = (path: string) => new URL(path, document.baseURI).href

/** Smallest module that uses SIMD: tells which engine build the device can run. */
const SIMD_PROBE = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])

async function startWorker(): Promise<Worker> {
  // Engine and language data are fetched here and handed over, so the worker itself
  // never has to load anything from inside the APK.
  const [engine, worker, data] = await Promise.all([
    fetch(asset(WebAssembly.validate(SIMD_PROBE) ? 'ocr/core-simd.js' : 'ocr/core.js')).then((r) => r.text()),
    fetch(asset('ocr/worker.js')).then((r) => r.text()),
    fetch(asset('ocr/por.bin')).then((r) => r.blob()),
  ])
  const dataUrl = URL.createObjectURL(data)
  // The only thing the worker fetches is the language file.
  const handover = `{ const load = self.fetch.bind(self); self.fetch = () => load(${JSON.stringify(dataUrl)}) }`
  const workerPath = URL.createObjectURL(new Blob(
    [engine, '\n;self.TesseractCore = TesseractCore;\n', handover, '\n', worker], { type: 'text/javascript' }))
  try {
    return await createWorker('por', OEM.LSTM_ONLY, { workerPath, workerBlobURL: false, langPath: asset('ocr'), cacheMethod: 'none', gzip: false })
  } finally {
    URL.revokeObjectURL(workerPath)
    URL.revokeObjectURL(dataUrl)
  }
}

const MAX_SIDE = 3200

async function toCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  // Transparent PNGs would otherwise turn black.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

/** Cuts a region out, enlarged, in grey, dark on light, with a margin: what the OCR reads best. */
function crop(source: HTMLCanvasElement, box: Box, scale: number): HTMLCanvasElement {
  const margin = 16
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(box.w * scale) + margin * 2
  canvas.height = Math.round(box.h * scale) + margin * 2
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, box.x, box.y, box.w, box.h, margin, margin, canvas.width - margin * 2, canvas.height - margin * 2)
  const w = canvas.width - margin * 2, h = canvas.height - margin * 2
  const image = ctx.getImageData(margin, margin, w, h)
  const p = image.data
  let sum = 0
  for (let i = 0; i < p.length; i += 4) {
    const grey = p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114
    p[i] = p[i + 1] = p[i + 2] = grey
    sum += grey
  }
  if (sum / (p.length / 4) < 128) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i]
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.putImageData(image, margin, margin)
  return canvas
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

async function readLines(worker: Worker, image: HTMLCanvasElement, mode: PSM): Promise<string[]> {
  await worker.setParameters({ tessedit_pageseg_mode: mode })
  const { data } = await worker.recognize(image, {}, { blocks: true })
  const words = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
    .map((w) => ({ text: w.text, x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0 }))
    .sort((a, b) => a.y - b.y)
  const tolerance = median(words.map((w) => w.h)) * 0.6
  const lines: (typeof words)[] = []
  for (const word of words) {
    const line = lines[lines.length - 1]
    if (line && word.y - line[line.length - 1].y < tolerance) line.push(word)
    else lines.push([word])
  }
  return lines.map((l) => l.sort((a, b) => a.x - b.x).map((w) => w.text).join(' ').trim()).filter(Boolean)
}

export type ImageProgress = (done: number, total: number) => void

export interface ImageReading { sections: Section[]; /** Set when no bars were found and the page was read as a whole. */ lines: string[] | null }

/** Reads the weekend image: a date to the right of each blue bar, and the roles below it. */
export async function readImage(file: Blob, onProgress: ImageProgress): Promise<ImageReading> {
  const canvas = await toCanvas(file)
  const { width, height } = canvas
  const bars = findBlueBars(canvas.getContext('2d')!.getImageData(0, 0, width, height).data, width, height)
  onProgress(0, Math.max(1, bars.length))
  const worker = await startWorker()
  try {
    const sections: Section[] = []
    const depths = bars.map((bar, i) => (bars[i + 1]?.y ?? height) - (bar.y + bar.h))
    const limit = Math.max(400, median(depths) * 1.3)
    for (const [i, bar] of bars.entries()) {
      const right = bar.x + bar.w
      const dateBox = { x: right, y: bar.y, w: Math.min(width - right, Math.max(400, bar.h * 12)), h: bar.h }
      let dateText = ''
      if (dateBox.w > 10) dateText = (await readLines(worker, crop(canvas, dateBox, Math.min(4, Math.max(1, 64 / bar.h))), PSM.SINGLE_LINE)).join(' ')
      if (!/\d/.test(dateText)) dateText = (await readLines(worker, crop(canvas, bar, Math.min(4, Math.max(1, 64 / bar.h))), PSM.SINGLE_LINE)).join(' ')

      const top = bar.y + bar.h
      const table = { x: bar.x, y: top, w: bar.w, h: Math.min(depths[i], limit) }
      // Bars are about as tall as a table row, which gives a good idea of the text size.
      const lines = table.h > 8 ? await readLines(worker, crop(canvas, table, Math.min(3, Math.max(1, 56 / bar.h))), PSM.SINGLE_BLOCK) : []
      sections.push({ dateText, lines })
      onProgress(i + 1, bars.length)
    }
    if (sections.some((s) => /\d/.test(s.dateText))) return { sections, lines: null }
    const scale = Math.min(3, Math.max(1, 2000 / width))
    return { sections: [], lines: await readLines(worker, crop(canvas, { x: 0, y: 0, w: width, h: height }, scale), PSM.AUTO) }
  } finally {
    await worker.terminate()
  }
}
