const PATHS = {
  pen: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1zM14.5 6.5l3 3',
  microphone: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6',
  laptop: 'M5 5.5h14v9.5H5zM2.5 18.5h19',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5',
  people: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 6.5M18 14.5c2.2.8 3.5 2.8 3.5 5.5',
  file: 'M6 3h8l4.5 4.5V21H6zM14 3v4.5h4.5M9 13h6M9 17h6',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01',
  calendar: 'M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.5V8M15.5 3.5V8',
  download: 'M12 4v11M7.5 11L12 15.5 16.5 11M4.5 20h15',
  upload: 'M12 15.5V4.5M7.5 9L12 4.5 16.5 9M4.5 20h15',
  alert: 'M12 4L2.8 19.5h18.4zM12 10v4.5M12 17.2h.01',
  refresh: 'M19.5 12a7.5 7.5 0 11-2.2-5.3L19.5 9M19.5 4v5h-5',
  more: 'M12 5.5h.01M12 12h.01M12 18.5h.01',
} as const
export type IconName = keyof typeof PATHS

export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg class="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
    fill="none" stroke="currentColor" stroke-width={name === 'more' ? 2.8 : 1.8} stroke-linecap="round" stroke-linejoin="round">
    <path d={PATHS[name]} />
  </svg>
)
/** The PDF draws the same shapes. Its parser needs the flags of every arc written apart. */
export const iconPath = (name: IconName) => PATHS[name]
