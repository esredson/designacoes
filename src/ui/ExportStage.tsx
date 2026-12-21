import { useEffect, useRef, useState } from 'preact/hooks'
import type { Schedule } from '../domain/types'
import { createPdf } from '../pdf/createPdf'
import { getState } from './store'

export function ExportStage({ schedule, onReady }: { schedule: Schedule; onReady: (bytes: Uint8Array | null) => void }) {
  const pages = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'working' | 'ready' | 'failed'>('working')
  useEffect(() => {
    let live = true
    onReady(null)
    ;(async () => {
      try {
        const bytes = await createPdf(schedule, getState().config)
        if (!live) return
        onReady(bytes)
        const { loadPdfjs } = await import('../extraction/pdfText')
        const { getDocument } = await loadPdfjs()
        const task = getDocument({ data: bytes.slice() })
        const pdf = await task.promise
        for (let n = 1; n <= pdf.numPages && live; n++) {
          const page = await pdf.getPage(n)
          const canvas = document.createElement('canvas')
          const width = (pages.current?.clientWidth ?? 360) * Math.min(3, window.devicePixelRatio || 1)
          const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
          canvas.width = Math.round(viewport.width)
          canvas.height = Math.round(viewport.height)
          await page.render({ canvas, viewport }).promise
          if (live) pages.current?.append(canvas)
        }
        await task.destroy()
        if (live) setState('ready')
      } catch (e) {
        console.error(e)
        if (live) setState('failed')
      }
    })()
    return () => { live = false; pages.current?.replaceChildren() }
  }, [schedule])
  return (
    <>
      <p class="lead">{state === 'failed' ? 'The preview could not be drawn.' : 'This is the page you will get. It is made fresh each time and not kept in the app.'}</p>
      <div class="preview" ref={pages} role="img" aria-label="Preview of the PDF" />
    </>
  )
}
