import type { ComponentChildren } from 'preact'
import { createPortal } from 'preact/compat'
import { useEffect, useRef, useState } from 'preact/hooks'
import { useBack } from './back'
import { Icon, type IconName } from './icons'
import { useText } from './store'

export function Sheet({ title, note, onClose, children }: { title: string; note?: string; onClose: () => void; children: ComponentChildren }) {
  const panel = useRef<HTMLDivElement>(null)
  const t = useText()
  useBack(onClose)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('is-locked')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('is-locked')
      before?.focus?.({ preventScroll: true })
    }
  }, [])
  // Outside the page itself, so that no bar can cover it.
  return createPortal(
    <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panel}>
        <header class="sheet-head">
          <div>
            <h2>{title}</h2>
            {note && <p>{note}</p>}
          </div>
          <button class="icon-button" aria-label={t.close} onClick={onClose}><Icon name="close" /></button>
        </header>
        <div class="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export interface Option { id: string; name: string; note?: string; tone?: 'plain' | 'amber' | 'red' | 'quiet'; selected?: boolean; trailing?: string }

export const OptionList = ({ options, onPick }: { options: Option[]; onPick: (id: string) => void }) => (
  <ul class="options">
    {options.map((o) => (
      <li key={o.id}>
        <button class={`option tone-${o.tone ?? 'plain'}`} aria-pressed={Boolean(o.selected)} onClick={() => onPick(o.id)}>
          <span class="option-text">
            <span class="option-name">{o.name}</span>
            {o.note && <span class="option-note">{o.note}</span>}
          </span>
          {o.trailing && <span class="option-trailing">{o.trailing}</span>}
          <span class="option-mark">{o.selected && <Icon name="check" />}</span>
        </button>
      </li>
    ))}
  </ul>
)

/** Label on the left, a value that opens a list on the right. The one row used for all editing. */
export function SelectRow({ label, icon, value, empty, note, tone = 'plain', onClick }: {
  label: string; icon?: IconName; value: string | null; empty: string; note?: string; tone?: 'plain' | 'amber' | 'red'; onClick: () => void
}) {
  const t = useText()
  return (
    <button class={`row tone-${tone}`} onClick={onClick} aria-label={t.change(label, value ?? empty)}>
      {icon && <span class="row-icon"><Icon name={icon} size={20} /></span>}
      <span class="row-label">{label}{note && <span class="row-note">{note}</span>}</span>
      <span class={`row-value ${value === null ? 'is-empty' : ''}`}>{value ?? empty}</span>
      <Icon name="down" size={16} />
    </button>
  )
}

export function TextRow({ label, value, placeholder, onInput, autoFocus }: {
  label: string; value: string; placeholder?: string; onInput: (value: string) => void; autoFocus?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (autoFocus) input.current?.focus() }, [])
  return (
    <label class="row">
      <span class="row-label">{label}</span>
      <input ref={input} class="row-input" value={value} placeholder={placeholder} autocomplete="off" autocapitalize="words" spellcheck={false}
        enterkeyhint="done" onInput={(e) => onInput(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    </label>
  )
}

export function Notice({ tone, title, children }: { tone: 'amber' | 'red'; title: string; children?: ComponentChildren }) {
  return (
    <section class={`notice tone-${tone}`}>
      <Icon name="alert" />
      <div><h2>{title}</h2>{children}</div>
    </section>
  )
}

interface ToastData { text: string; undo?: () => void }
let show: (toast: ToastData | null) => void = () => {}
export const toast = (text: string, undo?: () => void) => show({ text, undo })

export function ToastHost() {
  const [data, setData] = useState<ToastData | null>(null)
  const t = useText()
  show = setData
  useEffect(() => {
    if (!data) return
    const timer = setTimeout(() => setData(null), data.undo ? 7000 : 3500)
    return () => clearTimeout(timer)
  }, [data])
  return (
    <div class="toast-host" role="status">
      {data && (
        <div class="toast">
          <span>{data.text}</span>
          {data.undo && <button onClick={() => { data.undo!(); setData(null) }}>{t.undo}</button>}
        </div>
      )}
    </div>
  )
}

export function ScreenHead({ title, onBack, children }: { title: string; onBack: () => void; children?: ComponentChildren }) {
  const t = useText()
  return (
    <header class="screen-head">
      <button class="icon-button" aria-label={t.back} onClick={onBack}><Icon name="back" /></button>
      <h1>{title}</h1>
      {children}
    </header>
  )
}
