import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { TextPiece } from './midweek'

// Loading the worker code as a module makes pdf.js run in place. These files are a page or
// two long, and it avoids starting a worker inside the Android WebView.
let ready: Promise<unknown> | null = null
export function loadPdfjs() {
  ready ??= import('pdfjs-dist/legacy/build/pdf.worker.mjs').then((worker) => {
    ;(globalThis as unknown as { pdfjsWorker: unknown }).pdfjsWorker = worker
  })
  return ready.then(() => pdfjs)
}

export async function readPdfText(data: Uint8Array): Promise<TextPiece[][]> {
  const { getDocument } = await loadPdfjs()
  const task = getDocument({ data, useSystemFonts: false, isEvalSupported: false } as Parameters<typeof getDocument>[0])
  const pdf = await task.promise
  try {
    const pages: TextPiece[][] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const viewport = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      const pieces: TextPiece[] = []
      for (const item of content.items) {
        if (!('str' in item) || !item.str) continue
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5])
        pieces.push({ text: item.str, x0: x, x1: x + item.width, top: y })
      }
      pages.push(pieces)
    }
    return pages
  } finally {
    await task.destroy()
  }
}
