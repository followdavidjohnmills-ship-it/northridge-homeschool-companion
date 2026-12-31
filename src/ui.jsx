import { useEffect, useState } from 'react'
import { Avatar } from './avatars.jsx'

export function Check({ checked, onChange, label, big = false }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} className={`check ${checked ? 'on' : ''} ${big ? 'big' : ''}`} onClick={onChange}>
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 17.5l6.200 6.500L26 8.500" /></svg>
    </button>
  )
}

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

let toastSet = null
export function toast(msg, action) { toastSet?.({ msg, action, id: Date.now() }) }
export function ToastHost() {
  const [t, setT] = useState(null)
  toastSet = setT
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(null), t.action ? 8000 : 3200); return () => clearTimeout(h) }, [t])
  if (!t) return null
  return (
    <div className="toast" role="status" key={t.id}>
      <span>{t.msg}</span>
      {t.action && <button onClick={() => { t.action.fn(); setT(null) }}>{t.action.label}</button>}
    </div>
  )
}

export function KidTabs({ kids, value, onChange, all = false }) {
  if (kids.length <= 1 && !all) return null
  return (
    <div className="kid-tabs" role="tablist" aria-label="Choose a child">
      {all && <button role="tab" aria-selected={value === 'all'} className={value === 'all' ? 'on' : ''} onClick={() => onChange('all')}><span className="all-dot">All</span><span>Everyone</span></button>}
      {kids.map((k) => (
        <button key={k.id} role="tab" aria-selected={value === k.id} className={value === k.id ? 'on' : ''} onClick={() => onChange(k.id)}>
          <Avatar id={k.avatar} size={30} /><span>{k.nick}</span>
        </button>
      ))}
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (<label className="field"><span className="field-label">{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>)
}

export function DayPicker({ value, onChange, allowed = [1, 2, 3, 4, 5, 6, 0] }) {
  const names = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 0: 'Sun' }
  return (
    <div className="day-picker">
      {allowed.map((d) => (
        <button type="button" key={d} aria-pressed={value.includes(d)} className={value.includes(d) ? 'on' : ''} onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())}>{names[d]}</button>
      ))}
    </div>
  )
}

const PATHS = {
  x: 'M6 6l12 12M18 6L6 18',
  today: 'M5 4h14a1 1 0 011 1v15a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM8 2v4M16 2v4M8 13l3 3 5-6',
  week: 'M4 5h16v15H4zM4 10h16M9 5v15M15 5v15',
  print: 'M7 8V3h10v5M7 17H4v-7a2 2 0 012-2h12a2 2 0 012 2v7h-3M7 14h10v7H7z',
  folder: 'M3 6a1 1 0 011-1h5l2 2h8a1 1 0 011 1v11a1 1 0 01-1 1H4a1 1 0 01-1-1zM8 16l3-3 2 2 3-4',
  more: 'M4 7h16M4 12h16M4 17h16',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7z',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  loop: 'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5',
  umbrella: 'M12 3v2M3 13a9 9 0 0118 0zM12 13v6a2 2 0 01-4 0',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  lesson: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900c.600.500 1 1.200 1 2V16h5v-.100c0-.800.400-1.500 1-2A6 6 0 0012 3z',
  book: 'M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400',
  cloud: 'M7 18a4 4 0 010-8 5.500 5.500 0 0110.500 1.500A3.300 3.300 0 0117.500 18z',
  moon: 'M19 14.500A8 8 0 019.500 5a7.500 7.500 0 109.500 9.500z',
  pause: 'M8 5v14M16 5v14',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  board: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v11h-4z',
  month: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M8 13h.01M12 13h.01M16 13h.01M8 16.500h.01M12 16.500h.01',
  home: 'M4 11l8-7 8 7v9h-6v-6h-4v6H4z',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3',
  star: 'M12 3l2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z',
  test: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5',
  play: 'M8 5l11 7-11 7z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  users: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 4.500a3.500 3.500 0 010 6.500M18 14.500c2 .700 3 2.800 3 5.500',
}
export function Icon({ name, size = 22 }) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'grip' ? 2.6 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>)
}
