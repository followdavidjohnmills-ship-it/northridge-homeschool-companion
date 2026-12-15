import { useEffect, useState } from 'react'
import SampleModal from '../SampleModal.jsx'
import { NorthridgeAd } from '../ads.jsx'
import { deletePhoto, photoURL } from '../photos.js'
import { FEELINGS, attKey, attendanceDays, attendanceHours, fmt, isHoliday, markPresent, today, uid, undo, update, useStore, ymd } from '../store.js'
import { Field, Icon, KidTabs, Modal, toast } from '../ui.jsx'

function Thumb({ id, ...rest }) {
  const [url, setUrl] = useState(null)
  useEffect(() => { let live = true; photoURL(id).then((u) => live && setUrl(u)).catch(() => {}); return () => { live = false } }, [id])
  return url ? <img src={url} alt="" {...rest} /> : <div className="img-wait" {...rest} />
}

function Attendance({ s, kid }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return [d.getFullYear(), d.getMonth()] })
  const [sel, setSel] = useState(today())
  const days = attendanceDays(s, kid.id, s.family.yearStart, s.family.yearEnd)
  const hours = attendanceHours(s, kid.id, s.family.yearStart, s.family.yearEnd)
  const goal = s.family.goalDays || 0
  const pct = goal ? Math.min(1, days.length / goal) : 0
  const first = new Date(month[0], month[1], 1)
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: new Date(month[0], month[1] + 1, 0).getDate() }, (_, i) => ymd(new Date(month[0], month[1], i + 1)))]
  const shift = (n) => { const d = new Date(month[0], month[1] + n, 1); setMonth([d.getFullYear(), d.getMonth()]) }
  const rec = s.attendance[attKey(kid.id, sel)]
  return (
    <div className="att">
      <div className="att-top">
        <svg viewBox="0 0 120 120" className="ring" role="img" aria-label={`${days.length} days logged`}>
          <circle cx="60" cy="60" r="50" className="ring-bg" /><circle cx="60" cy="60" r="50" className="ring-fg" strokeDasharray={`${pct * 314} 314`} transform="rotate(-90 60 60)" />
          <text x="60" y="58" textAnchor="middle" className="ring-n">{days.length}</text><text x="60" y="78" textAnchor="middle" className="ring-l">{goal ? `of ${goal} days` : 'days'}</text>
        </svg>
        <div><h2>{kid.nick}'s school days</h2><p>Counted from {fmt(s.family.yearStart, { month: 'short', day: 'numeric', year: 'numeric' })}{hours ? `. ${Math.round(hours * 10) / 10} hours logged` : ''}</p><p className="hint">{s.family.autoAttend ? 'A day is counted the first time a lesson is checked off. Tap any day to fix it' : 'Tap a day to mark it'}</p></div>
      </div>
      <div className="cal">
        <header><button className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><Icon name="left" /></button><strong>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong><button className="icon-btn" aria-label="Next month" onClick={() => shift(1)}><Icon name="right" /></button></header>
        <div className="cal-grid">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <b key={i}>{d}</b>)}
          {cells.map((d, i) => d ? (
            <button key={d} className={`${s.attendance[attKey(kid.id, d)] ? 'on' : ''} ${d === sel ? 'sel' : ''} ${isHoliday(s, d) ? 'hol' : ''} ${d === today() ? 'now' : ''}`} aria-pressed={!!s.attendance[attKey(kid.id, d)]} aria-label={fmt(d)} onClick={() => { setSel(d); update((x) => markPresent(x, kid.id, d, !x.attendance[attKey(kid.id, d)])) }}>{Number(d.slice(8))}</button>
          ) : <span key={i} />)}
        </div>
      </div>
      {rec && (
        <div className="row hours-row">
          <span>{fmt(sel, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          <Field label="Hours, if your state counts them"><input type="number" min="0" max="24" step="0.25" inputMode="decimal" value={rec.hours ?? ''} onChange={(e) => update((x) => { x.attendance[attKey(kid.id, sel)].hours = e.target.value === '' ? null : Number(e.target.value) })} placeholder="Optional" /></Field>
        </div>
      )}
    </div>
  )
}

function Books({ s, kid }) {
  const [f, setF] = useState({ title: '', author: '', amount: '', date: today() })
  const books = s.books.filter((b) => b.kidId === kid.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const add = () => { if (!f.title.trim()) return; update((d) => d.books.push({ id: uid(), kidId: kid.id, title: f.title.trim(), author: f.author.trim(), amount: f.amount.trim(), date: f.date })); setF({ title: '', author: '', amount: '', date: f.date }) }
  return (
    <div>
      <div className="add-form">
        <Field label="Book title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
        <div className="row"><Field label="Author"><input value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} /></Field><Field label="Pages or minutes"><input value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field><Field label="Date"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value || today() })} /></Field></div>
        <button className="btn primary" disabled={!f.title.trim()} onClick={add}>Add to {kid.nick}'s book log</button>
      </div>
      {books.length === 0 ? <p className="empty-line">No books logged yet. Add the first one above</p> : (
        <ul className="rec-list">{books.map((b) => <li key={b.id}><span><strong>{b.title}</strong><span>{[b.author, b.amount, fmt(b.date, { month: 'short', day: 'numeric' })].filter(Boolean).join(', ')}</span></span><button className="icon-btn" aria-label={`Remove ${b.title}`} onClick={() => { update((d) => { d.books = d.books.filter((x) => x.id !== b.id) }, { undoable: true }); toast('Book removed', { label: 'Undo', fn: undo }) }}><Icon name="trash" size={18} /></button></li>)}</ul>
      )}
    </div>
  )
}

function Trips({ s }) {
  const [f, setF] = useState({ place: '', notes: '', date: today(), kids: s.kids.map((k) => k.id) })
  const trips = [...s.trips].sort((a, b) => (a.date < b.date ? 1 : -1))
  const add = () => { if (!f.place.trim()) return; update((d) => d.trips.push({ id: uid(), place: f.place.trim(), notes: f.notes.trim(), date: f.date, kids: f.kids })); setF({ ...f, place: '', notes: '' }) }
  return (
    <div>
      <div className="add-form">
        <div className="row"><Field label="Where you went"><input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field><Field label="Date"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value || today() })} /></Field></div>
        <Field label="What you saw and learned"><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {s.kids.length > 1 && <div className="chips small">{s.kids.map((k) => <button key={k.id} aria-pressed={f.kids.includes(k.id)} className={f.kids.includes(k.id) ? 'on' : ''} onClick={() => setF({ ...f, kids: f.kids.includes(k.id) ? f.kids.filter((x) => x !== k.id) : [...f.kids, k.id] })}>{k.nick}</button>)}</div>}
        <button className="btn primary" disabled={!f.place.trim()} onClick={add}>Add field trip</button>
      </div>
      {trips.length === 0 ? <p className="empty-line">No field trips yet. Museums, parks, the fire station and the grocery store all count</p> : (
        <ul className="rec-list">{trips.map((t) => <li key={t.id}><span><strong>{t.place}</strong><span>{[fmt(t.date, { month: 'short', day: 'numeric' }), t.notes, (t.kids || []).map((id) => s.kids.find((k) => k.id === id)?.nick).filter(Boolean).join(' and ')].filter(Boolean).join(', ')}</span></span><button className="icon-btn" aria-label={`Remove ${t.place}`} onClick={() => { update((d) => { d.trips = d.trips.filter((x) => x.id !== t.id) }, { undoable: true }); toast('Field trip removed', { label: 'Undo', fn: undo }) }}><Icon name="trash" size={18} /></button></li>)}</ul>
      )}
    </div>
  )
}

function Samples({ s, kid }) {
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(null)
  const mine = s.samples.filter((x) => x.kidId === kid.id)
  const groups = {}
  mine.forEach((x) => { (groups[x.subject] ||= []).push(x) })
  const cur = mine.find((x) => x.id === open)
  return (
    <div>
      <button className="btn primary" onClick={() => setAdding(true)}><Icon name="camera" /> Snap a work sample</button>
      {mine.length === 0 && <p className="empty-line">No work samples for {kid.nick} yet. Snap a workbook page, a drawing or a science project</p>}
      {Object.entries(groups).sort().map(([subject, list]) => (
        <section key={subject} className="gallery-group">
          <h3>{subject} <span>{list.length}</span></h3>
          <div className="gallery">{list.sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => <button key={x.id} onClick={() => setOpen(x.id)} aria-label={`${subject} sample from ${fmt(x.date)}`}><Thumb id={x.id} /><span>{fmt(x.date, { month: 'short', day: 'numeric' })}</span></button>)}</div>
        </section>
      ))}
      {adding && <SampleModal kidId={kid.id} onClose={() => setAdding(false)} />}
      {cur && (
        <Modal title={`${cur.subject}, ${fmt(cur.date, { month: 'long', day: 'numeric' })}`} onClose={() => setOpen(null)} wide>
          <Thumb id={cur.id} className="sample-full" />
          <Field label="Note"><input value={cur.note} onChange={(e) => update((d) => { d.samples.find((x) => x.id === cur.id).note = e.target.value })} /></Field>
          <div className="modal-actions"><button className="btn danger" onClick={() => { update((d) => { d.samples = d.samples.filter((x) => x.id !== cur.id) }); deletePhoto(cur.id).catch(() => {}); setOpen(null); toast('Work sample deleted') }}>Delete photo</button><button className="btn primary" onClick={() => setOpen(null)}>Done</button></div>
        </Modal>
      )}
    </div>
  )
}

// Make a Lesson results: each finished lesson with its check score, and each quick check.
function MadeLessons({ s, kid }) {
  const results = s.results.filter((r) => r.kidId === kid.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const checks = s.lessons.filter((l) => l.kidId === kid.id && l.check).sort((a, b) => (a.check.date < b.check.date ? 1 : -1))
  if (!results.length && !checks.length) return <p className="empty-line">Lessons {kid.nick} finishes from Make a Lesson show up here with their check scores</p>
  return (
    <div>
      {results.length > 0 && <ul className="rec-list">{results.map((r) => { const l = s.lessons.find((x) => x.id === r.lessonId); return <li key={r.id}><span><strong>{l?.lesson.title || 'Removed lesson'}</strong><span>{[fmt(r.date, { month: 'short', day: 'numeric' }), l?.lesson.subject, `check ${r.right} of ${r.total}`, r.feel ? `felt: ${FEELINGS[r.feel]}` : ''].filter(Boolean).join(', ')}</span></span><b className="score-chip">{r.total ? Math.round((r.right / r.total) * 100) : 0}%</b></li> })}</ul>}
      {checks.length > 0 && (<><h3 className="sub-h">Quick checks</h3><ul className="rec-list">{checks.map((l) => <li key={l.id}><span><strong>{l.check.subject} quick check</strong><span>{[fmt(l.check.date, { month: 'short', day: 'numeric' }), `${l.check.right} of ${l.check.total} right`, `weakest: ${l.check.weakest}`].join(', ')}</span></span></li>)}</ul></>)}
    </div>
  )
}

const TABS = [['attendance', 'Attendance'], ['samples', 'Work samples'], ['lessons', 'Lessons'], ['books', 'Books'], ['trips', 'Field trips']]
export default function Portfolio() {
  const s = useStore()
  const [tab, setTab] = useState('attendance')
  const [kidId, setKidId] = useState(s.kids[0]?.id)
  const kid = s.kids.find((k) => k.id === kidId) || s.kids[0]
  if (!kid) return <div className="page"><div className="empty"><h2>Add a child first</h2><a className="btn primary" href="#more">Open More</a></div></div>
  return (
    <div className="page portfolio">
      <header className="page-head"><h1>Portfolio</h1><a className="btn small" href="#print">Print the summary</a></header>
      <div className="seg tabs" role="tablist">{TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}</div>
      {tab !== 'trips' && <KidTabs kids={s.kids} value={kid.id} onChange={setKidId} />}
      {tab === 'attendance' && <Attendance s={s} kid={kid} />}
      {tab === 'samples' && <Samples s={s} kid={kid} />}
      {tab === 'books' && <Books s={s} kid={kid} />}
      {tab === 'lessons' && <MadeLessons s={s} kid={kid} />}
      {tab === 'trips' && <Trips s={s} />}
      {tab === 'attendance' && <NorthridgeAd s={s} kind="testing" spot="portfolio" />}
    </div>
  )
}
