import { useState } from 'preact/hooks'
import { LANGUAGES, type Language } from './i18n'
import { Icon } from './icons'
import { Sheet } from './kit'
import { setLanguage, useStore, useText } from './store'

const Flag = ({ language }: { language: Language }) => (
  <svg class="flag" viewBox="0 0 28 20" aria-hidden="true">
    {language === 'pt' ? (
      <>
        <rect width="28" height="20" fill="#1a9447" />
        <path d="M14 2.4 25.2 10 14 17.6 2.8 10z" fill="#ffd22e" />
        <circle cx="14" cy="10" r="4.3" fill="#23398f" />
        <path d="M9.9 9.2a10 10 0 0 1 8.2 2.3" fill="none" stroke="#fff" stroke-width="1" />
      </>
    ) : (
      <>
        <rect width="28" height="20" fill="#fff" />
        {[0, 2, 4, 6].map((i) => <rect key={i} y={(i * 20) / 7} width="28" height={20 / 7} fill="#c8313e" />)}
        <rect width="12.5" height={(4 * 20) / 7} fill="#2b3f7e" />
        {[2.6, 6.2, 9.8].flatMap((x) => [2.7, 5.7, 8.7].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.85" fill="#fff" />))}
      </>
    )}
  </svg>
)

/** Shows the language in use, and lets it be changed on any screen. */
export function LanguageButton() {
  const { language } = useStore()
  const t = useText()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button class="icon-button" aria-label={`${t.language}: ${LANGUAGES.find((l) => l.id === language)!.name}`} onClick={() => setOpen(true)}>
        <Flag language={language} />
      </button>
      {open && (
        <Sheet title={t.language} onClose={() => setOpen(false)}>
          <ul class="options">
            {LANGUAGES.map((l) => (
              <li key={l.id}>
                <button class="option" lang={l.id} aria-pressed={l.id === language} onClick={() => { setLanguage(l.id); setOpen(false) }}>
                  <Flag language={l.id} />
                  <span class="option-text"><span class="option-name">{l.name}</span></span>
                  <span class="option-mark">{l.id === language && <Icon name="check" />}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  )
}
