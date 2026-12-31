import { useState } from 'react'
import { Avatar } from '../avatars.jsx'
import { BookJacket, CoverPicker, LOOKS, lookOf } from '../covers.jsx'
import { bookFinish, finishBook, fmt, lessonCoins, readKey, setPending, tintOf, today, toggleRead, uid, undo, update, useStore } from '../store.js'
import { useKidMode } from '../kidmode.js'
import { DayPicker, Field, Icon, Modal, toast } from '../ui.jsx'

function BookModal({ book, kids, onClose }) {
  const [b, setB] = useState(book.id ? book : { kidId: kids[0].id, title: '', author: '', unit: 'pages', total: 120, at: 0, per: 10, days: [1, 2, 3, 4, 5], cover: null, look: Math.floor(Math.random() * LOOKS.length), ...book })
  const set = (p) => setB((x) => ({ ...x, ...p }))
  const num = (k, min) => (e) => set({ [k]: Math.max(min, parseInt(e.target.value, 10) || 0) })
  const ok = b.title.trim() && b.total > 0 && b.per > 0 && b.at <= b.total && b.days.length
  function save() {
    update((d) => {
      const clean = { ...b, title: b.title.trim(), author: b.author.trim() }
      let mine = d.shelf.find((x) => x.id === b.id)
      if (mine) Object.assign(mine, clean)
      else { mine = { ...clean, id: uid(), from: today(), doneOn: null }; d.shelf.push(mine) }
      if (mine.at >= mine.total) { if (!mine.doneOn) finishBook(d, mine, today()) }
      else if (mine.doneOn) { mine.doneOn = null; d.books = d.books.filter((x) => x.id !== `shelf-${mine.id}`) }
    })
    onClose()
  }
  return (
    <Modal title={book.id ? 'Edit book' : 'Add a book'} onClose={onClose}>
      <Field label="Title"><input autoFocus={!book.id} maxLength={80} value={b.title} onChange={(e) => set({ title: e.target.value })} placeholder="The Secret Garden" /></Field>
      <div className="row">
        <Field label="Author"><input maxLength={60} value={b.author} onChange={(e) => set({ author: e.target.value })} placeholder="Optional" /></Field>
        <Field label="Who is reading"><select value={b.kidId} onChange={(e) => set({ kidId: e.target.value })}>{kids.map((k) => <option key={k.id} value={k.id}>{k.nick}</option>)}</select></Field>
      </div>
      <CoverPicker tall value={b.cover} onChange={(cover) => set({ cover })}><BookJacket book={{ ...b, cover: null, title: b.title || 'Title' }} /></CoverPicker>
      {!b.cover && <div className="tints" role="radiogroup" aria-label="Cover color">{LOOKS.map(([bg], i) => <button type="button" key={bg} role="radio" aria-checked={b.look === i} aria-label={`Color ${i + 1}`} className={b.look === i ? 'on' : ''} style={{ background: bg }} onClick={() => set({ look: i })} />)}</div>}
      <div className="seg" role="radiogroup" aria-label="Count by">{['pages', 'chapters'].map((u) => <button type="button" key={u} role="radio" aria-checked={b.unit === u} className={b.unit === u ? 'on' : ''} onClick={() => set({ unit: u, ...(book.id ? {} : u === 'pages' ? { total: 120, per: 10 } : { total: 20, per: 1 }) })}>{u === 'pages' ? 'Pages' : 'Chapters'}</button>)}</div>
      <div className="row">
        <Field label={`How many ${b.unit}`}><input type="number" min="1" inputMode="numeric" value={b.total || ''} onChange={num('total', 0)} /></Field>
        <Field label="Read so far"><input type="number" min="0" inputMode="numeric" value={b.at} onChange={num('at', 0)} /></Field>
        <Field label="Each time"><input type="number" min="1" inputMode="numeric" value={b.per || ''} onChange={num('per', 0)} /></Field>
      </div>
      <span className="field-label">Reading days</span>
      <DayPicker value={b.days} onChange={(days) => set({ days })} />
      <div className="modal-actions">
        {book.id && <button className="btn danger" onClick={() => { update((d) => { d.shelf = d.shelf.filter((x) => x.id !== book.id) }, { undoable: true }); toast('Book taken off the shelf', { label: 'Undo', fn: undo }); onClose() }}>Remove</button>}
        <button className="btn primary" disabled={!ok} onClick={save}>{book.id ? 'Save' : 'Put it on the shelf'}</button>
      </div>
    </Modal>
  )
}

export default function Books() {
  const s = useStore()
  const kidm = useKidMode()
  const [edit, setEdit] = useState(null)
  if (!s.kids.length) return (<div className="page"><div className="empty"><h2>Add a child to get started</h2><a className="btn primary" href="#more">Open More</a></div></div>)
  return (
    <div className="page books">
      <header className="page-head"><h1>Bookshelf</h1>{!kidm.on && <button className="btn primary" onClick={() => setEdit({})}><Icon name="plus" size={18} /> Add a book</button>}</header>
      {s.kids.filter((k) => !kidm.kidId || k.id === kidm.kidId).map((k) => {
        const now = s.shelf.filter((b) => b.kidId === k.id && !b.doneOn)
        const done = s.books.filter((b) => b.kidId === k.id).sort((a, b) => (a.date < b.date ? 1 : -1))
        const t = tintOf(s, k)
        return (
          <section key={k.id} className="lib" style={{ '--tint': t.bg, '--deep': t.deep }} data-lib={k.id}>
            <header><Avatar id={k.avatar} size={40} /><h2>{k.nick}</h2><span>{done.length} finished</span></header>
            <div className="lib-now">
              {now.map((b) => {
                const end = bookFinish(s, b)
                const read = !!s.readLog[readKey(b.id, today())]
                return (
                  <article key={b.id} className="lib-book">
                    <button className="lib-cover" disabled={kidm.on} onClick={() => setEdit(b)} aria-label={`Edit ${b.title}`}><BookJacket book={b} /></button>
                    <div>
                      <strong>{b.title}</strong>
                      <progress value={b.at} max={b.total} aria-label={`${b.at} of ${b.total} ${b.unit}`} />
                      <span>{b.at} of {b.total} {b.unit}</span>
                      {end && <span>Done by {fmt(end, { month: 'short', day: 'numeric' })}</span>}
                      <button className={`btn small ${read ? '' : 'primary'}`} aria-pressed={read} onClick={() => { const last = !read && b.at + b.per >= b.total; const key = `${today()}|read:${b.id}`, wait = !!s.pending[key]; if (kidm.on && s.family.approve && read && !wait) return toast('A grown up already said OK to this one'); toggleRead(b.id, today()); if (kidm.on && s.family.approve && !read) setPending(today(), { tid: `read:${b.id}`, kidId: k.id, subject: b.title, title: '', coins: lessonCoins(s) }, true); else if (read && wait) setPending(today(), { tid: `read:${b.id}` }, false); if (last) toast(`${k.nick} finished ${b.title}`) }}>{read ? 'Read today' : `Read ${Math.min(b.per, b.total - b.at)} ${b.unit === 'chapters' && b.per === 1 ? 'chapter' : b.unit}`}</button>
                    </div>
                  </article>
                )
              })}
              {!kidm.on && <button className="lib-add" onClick={() => setEdit({ kidId: k.id })}><Icon name="plus" />{now.length ? 'Another book' : `Start a book with ${k.nick}`}</button>}
            </div>
            <div className="shelf" aria-label={`Books ${k.nick} finished`}>
              {done.slice(0, 40).map((b, i) => { const src = s.shelf.find((x) => `shelf-${x.id}` === b.id); const [bg, fg] = lookOf(src || b); return <span key={b.id} className="spine" style={{ background: bg, color: fg, height: 84 + ((b.title.length * 7 + i * 5) % 34), width: 26 + (b.title.length % 3) * 5 }} title={`${b.title}, ${fmt(b.date, { month: 'short', day: 'numeric' })}`}><b>{b.title}</b></span> })}
              {!done.length && <p>Finished books line up here</p>}
            </div>
          </section>
        )
      })}
      <p className="hint">Books planned for today show up on the board. Finished books go into the Portfolio book log by themselves</p>
      {edit && <BookModal book={edit} kids={s.kids} onClose={() => setEdit(null)} />}
    </div>
  )
}
