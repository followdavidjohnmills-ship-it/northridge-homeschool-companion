import { useState } from 'react'
import { Avatar } from '../avatars.jsx'
import { addDays, choresFor, fmt, isHoliday, isSchoolDay, parseDate, tintOf, today, useStore, weekStart, ymd } from '../store.js'
import { Icon } from '../ui.jsx'

export default function Month({ date, openDay }) {
  const s = useStore()
  const [m, setM] = useState(`${date.slice(0, 7)}-01`)
  const shift = (n) => { const d = parseDate(m); setM(ymd(new Date(d.getFullYear(), d.getMonth() + n, 1))) }
  const start = weekStart(m)
  const last = ymd(new Date(parseDate(m).getFullYear(), parseDate(m).getMonth() + 1, 0))
  const cells = []
  for (let d = start; d <= last || cells.length % 7; d = addDays(d, 1)) cells.push(d)
  const count = (kidId, d) => {
    const items = s.items.filter((it) => it.kidId === kidId && it.date === d)
    const loops = s.loopLog.filter((l) => l.kidId === kidId && l.date === d).length
    return { total: items.length + loops, done: items.filter((it) => it.done).length + loops }
  }
  return (
    <div className="page month">
      <header className="page-head"><h1>{fmt(m, { month: 'long', year: 'numeric' })}</h1>
        <div className="week-nav"><button className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><Icon name="left" /></button><button className="btn small" onClick={() => setM(`${today().slice(0, 7)}-01`)}>This month</button><button className="icon-btn" aria-label="Next month" onClick={() => shift(1)}><Icon name="right" /></button></div>
      </header>
      <div className="mo-key">{s.kids.map((k) => <span key={k.id}><i style={{ background: tintOf(s, k).deep }} /><Avatar id={k.avatar} size={22} />{k.nick}</span>)}</div>
      <div className="mo-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <b key={d}>{d}</b>)}
        {cells.map((d) => {
          const hol = isHoliday(s, d)
          const trip = s.trips.find((t) => t.date === d)
          const rows = s.kids.map((k) => ({ k, ...count(k.id, d) })).filter((r) => r.total)
          const all = rows.length > 0 && rows.every((r) => r.done === r.total)
          const errands = s.kids.reduce((n, k) => n + choresFor(s, k.id, d).filter((c) => c.once).length, 0)
          return (
            <button key={d} className={`mo-day ${d.slice(0, 7) !== m.slice(0, 7) ? 'out' : ''} ${d === today() ? 'now' : ''} ${hol || !isSchoolDay(s, d) ? 'off' : ''}`} onClick={() => openDay(d)} aria-label={`${fmt(d)}, ${rows.map((r) => `${r.k.nick} ${r.done} of ${r.total}`).join(', ') || 'nothing planned'}`}>
              <span className="mo-n">{Number(d.slice(8))}{all && <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2L24 16 38 20 24 24 20 38 16 24 2 20 16 16Z" fill="#e9a93a" /></svg>}</span>
              {hol && <em>{hol.label || 'Day off'}</em>}
              {trip && <em className="trip">{trip.place}</em>}
              {errands > 0 && <em className="errand">{errands} to do</em>}
              {rows.map((r) => { const t = tintOf(s, r.k); return <i key={r.k.id} className="mo-bar" style={{ background: t.bg }}><u style={{ width: `${(r.done / r.total) * 100}%`, background: t.deep }} /></i> })}
            </button>
          )
        })}
      </div>
      <p className="hint">Each bar fills as lessons get done, and a star marks a finished day. Tap a day to open its board</p>
    </div>
  )
}
