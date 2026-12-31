import { useState } from 'react'
import { useKidMode } from '../kidmode.js'
import { addDays, fmt, today, uid, undo, update, useStore, weekStart } from '../store.js'
import { Check, Icon, toast } from '../ui.jsx'

const LOOKS = ['#fff3b8', '#d3e6fb', '#fbdadf', '#cdeedd', '#e3dcfa']
export default function Family() {
  const s = useStore()
  const kid = useKidMode().on
  const [start, setStart] = useState(weekStart(today()))
  const [note, setNote] = useState(''), [item, setItem] = useState('')
  const addNote = () => { if (!note.trim()) return; update((d) => { d.notes.unshift({ id: uid(), text: note.trim().slice(0, 240), look: d.notes.length % LOOKS.length, on: today() }) }); setNote('') }
  const addItem = () => { const l = item.split(',').map((x) => x.trim()).filter(Boolean); if (!l.length) return; update((d) => l.forEach((t) => d.grocery.push({ id: uid(), t: t.slice(0, 60), done: false }))); setItem('') }
  const got = s.grocery.filter((g) => g.done).length
  return (
    <div className="page family-page">
      <header className="page-head"><h1>Family board</h1></header>
      <section className="notes">
        {!kid && <form className="note add" onSubmit={(e) => { e.preventDefault(); addNote() }}><textarea aria-label="New note" rows={3} maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Dentist at 2, bring library books" /><button className="btn small primary" disabled={!note.trim()}>Pin it</button></form>}
        {s.notes.map((n) => <div key={n.id} className="note" style={{ background: LOOKS[n.look % LOOKS.length] }}><p>{n.text}</p><small>{fmt(n.on, { month: 'short', day: 'numeric' })}</small>{!kid && <button className="icon-btn" aria-label="Take the note down" onClick={() => { update((d) => { d.notes = d.notes.filter((x) => x.id !== n.id) }, { undoable: true }); toast('Note taken down', { label: 'Undo', fn: undo }) }}><Icon name="x" size={16} /></button>}</div>)}
        {kid && !s.notes.length && <p className="hint">No notes today</p>}
      </section>
      <div className="fam-cols">
        <section className="card">
          <header className="acct-head"><h2>Dinners</h2><span className="week-nav"><button className="icon-btn" aria-label="Week before" onClick={() => setStart(addDays(start, -7))}><Icon name="left" size={18} /></button><button className="icon-btn" aria-label="Week after" onClick={() => setStart(addDays(start, 7))}><Icon name="right" size={18} /></button></span></header>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addDays(start, i); return <label key={d} className={`meal ${d === today() ? 'now' : ''}`}><b>{fmt(d, { weekday: 'short' })} <small>{Number(d.slice(8))}</small></b>{kid ? <span>{s.meals[d]?.dinner}</span> : <input key={`${d}${s.meals[d]?.dinner || ''}`} maxLength={80} defaultValue={s.meals[d]?.dinner || ''} placeholder="What is for dinner" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (s.meals[d]?.dinner || '')) update((x) => { if (v) x.meals[d] = { dinner: v }; else delete x.meals[d] }) }} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />}</label> })}
        </section>
        {!kid && <section className="card">
          <header className="acct-head"><h2>Shopping list</h2>{got > 0 && <button className="btn small" onClick={() => { update((d) => { d.grocery = d.grocery.filter((g) => !g.done) }, { undoable: true }); toast('Cleared', { label: 'Undo', fn: undo }) }}>Clear {got} bought</button>}</header>
          <form className="row add-step" onSubmit={(e) => { e.preventDefault(); addItem() }}><input aria-label="Add to the list" value={item} onChange={(e) => setItem(e.target.value)} placeholder="Milk, eggs, glue sticks" /><button className="btn" disabled={!item.trim()}>Add</button></form>
          {s.grocery.map((g) => <div key={g.id} className={`step ${g.done ? 'done' : ''}`}><Check checked={g.done} label={g.t} onChange={() => update((d) => { const x = d.grocery.find((y) => y.id === g.id); x.done = !x.done })} /><span>{g.t}</span></div>)}
        </section>}
      </div>
    </div>
  )
}
