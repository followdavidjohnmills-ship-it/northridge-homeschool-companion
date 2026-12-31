import { useRef, useState } from 'react'
import { Avatar } from '../avatars.jsx'
import { NORTHRIDGE_LINKS, RHYTHMS, US_STATES, gradeLabel } from '../data.js'
import { blobToDataURL, clearPhotos, dataURLToBlob, getPhoto, putPhoto } from '../photos.js'
import SubjectEditor from '../SubjectEditor.jsx'
import { DAY_NAMES, TINTS, attendanceDays, attKey, blankState, completedLog, doneCount, download, ensureLoop, fmt, getState, lessonTitle, rebuildAll, replaceState, subjectProgress, toCSV, today, uid, undo, update, useStore } from '../store.js'
import { AccountCard } from '../Account.jsx'
import { BRAND } from '../brand.js'
import { pinHash, setKidMode } from '../kidmode.js'
import { useAccount } from '../sync.js'
import { DayPicker, Field, Icon, Modal, toast } from '../ui.jsx'
import { KidFields } from './Setup.jsx'

function KidModal({ kid, onClose }) {
  const [k, setK] = useState(kid || { id: uid(), nick: '', avatar: 'n1', grade: '1', tint: TINTS[getState().kids.length % TINTS.length].id })
  const save = () => { update((d) => { const i = d.kids.findIndex((x) => x.id === k.id); const clean = { ...k, nick: k.nick.trim() }; if (i >= 0) d.kids[i] = clean; else { d.kids.push(clean); ensureLoop(d, k.id) } }); onClose() }
  const remove = () => {
    update((d) => {
      d.kids = d.kids.filter((x) => x.id !== k.id); d.subjects = d.subjects.filter((x) => x.kidId !== k.id); d.items = d.items.filter((x) => x.kidId !== k.id)
      d.loopLog = d.loopLog.filter((x) => x.kidId !== k.id); d.books = d.books.filter((x) => x.kidId !== k.id); d.samples = d.samples.filter((x) => x.kidId !== k.id)
      d.chores = d.chores.filter((x) => x.kidId !== k.id); d.spends = d.spends.filter((x) => x.kidId !== k.id); Object.keys(d.choreLog).forEach((key) => d.choreLog[key].kidId === k.id && delete d.choreLog[key])
      d.shelf = d.shelf.filter((x) => x.kidId !== k.id); Object.keys(d.readLog).forEach((key) => d.readLog[key].kidId === k.id && delete d.readLog[key]); delete d.loop[k.id]
      Object.keys(d.attendance).forEach((key) => key.startsWith(k.id + '|') && delete d.attendance[key])
    }, { undoable: true })
    toast(`${k.nick} and their records were removed`, { label: 'Undo', fn: undo }); onClose()
  }
  return (
    <Modal title={kid ? `Edit ${kid.nick}` : 'Add a child'} onClose={onClose}>
      <p className="hint">Nickname and avatar only. Please do not enter a real name or birthday</p>
      <KidFields kid={k} onChange={setK} />
      <div className="modal-actions">{kid && <button className="btn danger" onClick={remove}>Remove child</button>}<button className="btn primary" disabled={!k.nick.trim()} onClick={save}>{kid ? 'Save' : 'Add child'}</button></div>
    </Modal>
  )
}

function KidsModeCard({ s }) {
  const [pin, setPin] = useState(''), [ask, setAsk] = useState(false)
  const set = (patch) => update((d) => Object.assign(d.family, patch))
  const enter = (kidId) => { if (!s.family.pin) return setAsk(true); setKidMode({ kidId }); location.hash = 'today' }
  return (
    <section className="card">
      <h2>Kids mode</h2>
      <p className="hint">Hand this device to a child. They can check things off and read, but not change the plan. Your PIN brings the full app back</p>
      <div className="who-row">{s.kids.map((k) => <button key={k.id} className="btn" onClick={() => enter(k.id)}><Avatar id={k.avatar} size={28} /> {k.nick}</button>)}{s.kids.length > 1 && <button className="btn" onClick={() => enter(null)}><Icon name="users" size={20} /> All of them</button>}</div>
      <label className="switch-row"><input type="checkbox" checked={!!s.family.approve} onChange={(e) => set({ approve: e.target.checked })} /> I say OK before a child's coins count</label>
      <button className="btn small" onClick={() => setAsk(true)}>{s.family.pin ? 'Change the PIN' : 'Set a PIN'}</button>
      {ask && <Modal title={s.family.pin ? 'New PIN' : 'Set a PIN first'} onClose={() => setAsk(false)}><form onSubmit={async (e) => { e.preventDefault(); set({ pin: await pinHash(pin) }); setPin(''); setAsk(false); toast('PIN saved') }}><p>Four numbers a child will not guess</p><input className="code-in" inputMode="numeric" autoComplete="off" aria-label="New PIN" maxLength={4} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /><div className="modal-actions"><button className="btn primary" disabled={pin.length !== 4}>Save PIN</button></div></form></Modal>}
    </section>
  )
}

export default function More() {
  const s = useStore()
  const { me } = useAccount()
  const [kidModal, setKidModal] = useState(null)
  const [subModal, setSubModal] = useState(null)
  const [hol, setHol] = useState({ start: '', end: '', label: '' })
  const [confirmReset, setConfirmReset] = useState(false)
  const fileRef = useRef()
  const fam = (patch, rebuild = false) => update((d) => { Object.assign(d.family, patch); if (rebuild) rebuildAll(d, today()) })

  function exportAttendance() {
    const rows = [['Child', 'Date', 'Present', 'Hours']]
    s.kids.forEach((k) => attendanceDays(s, k.id).forEach((d) => rows.push([k.nick, d, 'Yes', s.attendance[attKey(k.id, d)]?.hours ?? ''])))
    download('attendance.csv', toCSV(rows))
  }
  function exportLessons() {
    const rows = [['Child', 'Date', 'Subject', 'Lesson', 'Curriculum']]
    s.kids.forEach((k) => completedLog(s, k.id).forEach((e) => rows.push([k.nick, e.date, e.subject, e.title, e.curriculum])))
    download('completed-lessons.csv', toCSV(rows))
  }
  function exportBooks() {
    const rows = [['Child', 'Date', 'Title', 'Author', 'Pages or minutes']]
    s.books.forEach((b) => rows.push([s.kids.find((k) => k.id === b.kidId)?.nick, b.date, b.title, b.author, b.amount]))
    s.trips.forEach((t) => rows.push([(t.kids || []).map((id) => s.kids.find((k) => k.id === id)?.nick).join(' and '), t.date, `Field trip: ${t.place}`, '', t.notes]))
    download('books-and-field-trips.csv', toCSV(rows))
  }
  async function backup() {
    const photos = {}
    const ids = [...s.samples.map((x) => x.id), ...s.subjects.map((x) => x.cover), ...s.shelf.map((x) => x.cover)].filter(Boolean)
    for (const id of ids) { const b = await getPhoto(id).catch(() => null); if (b) photos[id] = await blobToDataURL(b) }
    download(`homeschool-companion-backup-${today()}.json`, JSON.stringify({ app: 'nhc', v: 1, state: getState(), photos }), 'application/json')
  }
  async function restore(e) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (data.app !== 'nhc' || !data.state) throw new Error('not a backup')
      for (const [id, url] of Object.entries(data.photos || {})) await putPhoto(id, await dataURLToBlob(url))
      replaceState(data.state); toast('Backup restored')
    } catch { toast('That file is not a Homeschool Companion backup') }
  }

  return (
    <div className="page more">
      <header className="page-head"><h1>More</h1></header>

      <AccountCard />

      <section className="card">
        <h2>Kids</h2>
        <ul className="rec-list">{s.kids.map((k) => <li key={k.id}><Avatar id={k.avatar} size={40} /><span><strong>{k.nick}</strong><span>{gradeLabel(k.grade)}</span></span><button className="btn small" onClick={() => setKidModal(k)}>Edit</button></li>)}</ul>
        <button className="btn ghost" onClick={() => setKidModal('new')}><Icon name="plus" size={18} /> Add a child</button>
      </section>

      <KidsModeCard s={s} />

      {s.family.showLinks && (
        <a className="card tests-link" href="#tests"><img src="./paige.jpg" alt="" width="56" height="56" /><span><strong>Free tests with Paige</strong><span className="hint">Find the right grade and save the results here</span></span><Icon name="right" /></a>
      )}

      <section className="card">
        <h2>Subjects and curricula</h2>
        {s.kids.map((k) => (
          <div key={k.id} className="sub-group">
            <h3><Avatar id={k.avatar} size={24} /> {k.nick}</h3>
            <ul className="rec-list">
              {s.subjects.filter((x) => x.kidId === k.id).map((sub) => {
                const done = doneCount(s, sub)
                const p = subjectProgress(s, sub)
                return (<li key={sub.id}><i className="dot" style={{ background: sub.color }} /><span><strong>{sub.name}</strong><span>{[sub.curriculum, sub.mode === 'loop' ? 'Loop' : sub.days.map((d) => DAY_NAMES[d]).join(' '), sub.plan.type !== 'open' ? (p && p.done >= p.total ? 'finished' : `next: ${lessonTitle(sub, done) || 'finished'}`) : ''].filter(Boolean).join(', ')}</span>{p && p.done < p.total && <span className={`finish ${p.finish > s.family.yearEnd ? 'over' : ''}`}><progress value={p.done} max={p.total} aria-label={`${p.done} of ${p.total} lessons`} />{p.done} of {p.total}{p.finish ? `, finishes ${fmt(p.finish, { month: 'short', day: 'numeric', year: 'numeric' })}${p.finish > s.family.yearEnd ? ', after your last day' : ''}` : ''}</span>}</span><button className="btn small" onClick={() => setSubModal({ subjectId: sub.id })}>Edit</button></li>)
              })}
            </ul>
            <button className="btn ghost" onClick={() => setSubModal({ kidId: k.id })}><Icon name="plus" size={18} /> Add a subject for {k.nick}</button>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>School year</h2>
        <div className="row">
          <Field label="First day"><input type="date" value={s.family.yearStart} onChange={(e) => e.target.value && fam({ yearStart: e.target.value })} /></Field>
          <Field label="Last day"><input type="date" value={s.family.yearEnd} onChange={(e) => e.target.value && fam({ yearEnd: e.target.value }, true)} /></Field>
        </div>
        <span className="field-label">School days</span>
        <DayPicker value={s.family.schoolDays} onChange={(days) => days.length && update((d) => { d.family.schoolDays = days; d.subjects.forEach((sub) => { const keep = sub.days.filter((x) => days.includes(x)); sub.days = keep.length ? keep : days.slice(0, 1) }); rebuildAll(d, today()) })} />
        <Field label="Family rhythm"><select value={s.family.rhythm} onChange={(e) => fam({ rhythm: e.target.value })}>{RHYTHMS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        <div className="row">
          <Field label="School starts at" hint="Today lays lessons out from this time"><input type="time" step="300" value={s.family.dayStart || '08:30'} onChange={(e) => e.target.value && fam({ dayStart: e.target.value })} /></Field>
          <Field label="Break between lessons"><select value={s.family.gapMin ?? 10} onChange={(e) => fam({ gapMin: Number(e.target.value) })}>{[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m ? `${m} minutes` : 'No break'}</option>)}</select></Field>
        </div>
        <span className="field-label">Holidays and breaks</span>
        {s.family.holidays.length > 0 && <ul className="rec-list">{s.family.holidays.map((h) => <li key={h.id}><span><strong>{h.label || 'Day off'}</strong><span>{fmt(h.start, { month: 'short', day: 'numeric' })}{h.end && h.end !== h.start ? ` to ${fmt(h.end, { month: 'short', day: 'numeric' })}` : ''}</span></span><button className="icon-btn" aria-label="Remove holiday" onClick={() => update((d) => { d.family.holidays = d.family.holidays.filter((x) => x.id !== h.id); rebuildAll(d, today()) })}><Icon name="trash" size={18} /></button></li>)}</ul>}
        <div className="row holiday-add">
          <Field label="Name"><input value={hol.label} onChange={(e) => setHol({ ...hol, label: e.target.value })} placeholder="Christmas break" /></Field>
          <Field label="From"><input type="date" value={hol.start} onChange={(e) => setHol({ ...hol, start: e.target.value })} /></Field>
          <Field label="To"><input type="date" value={hol.end} min={hol.start} onChange={(e) => setHol({ ...hol, end: e.target.value })} /></Field>
        </div>
        <button className="btn" disabled={!hol.start} onClick={() => { update((d) => { d.family.holidays.push({ id: uid(), start: hol.start, end: hol.end && hol.end >= hol.start ? hol.end : hol.start, label: hol.label.trim() }); d.family.holidays.sort((a, b) => (a.start < b.start ? -1 : 1)); rebuildAll(d, today()) }); setHol({ start: '', end: '', label: '' }); toast('Break added. Lessons moved around it') }}>Add break</button>
      </section>

      <section className="card">
        <h2>Records</h2>
        <div className="row">
          <Field label="State"><select value={s.family.state} onChange={(e) => fam({ state: e.target.value })}><option value="">Not set</option>{US_STATES.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Days goal for the year" hint="Your own target. Many families use 180"><input type="number" min="0" inputMode="numeric" value={s.family.goalDays} onChange={(e) => fam({ goalDays: Math.max(0, parseInt(e.target.value, 10) || 0) })} /></Field>
        </div>
        <label className="switch-row"><input type="checkbox" checked={s.family.autoAttend} onChange={(e) => fam({ autoAttend: e.target.checked })} /> Count a school day when the first lesson is checked off</label>
        <span className="field-label">When Life Happened is tapped</span>
        <div className="seg" role="radiogroup" aria-label="Life Happened behavior">
          <button role="radio" aria-checked={s.family.lifeMode === 'shift'} className={s.family.lifeMode === 'shift' ? 'on' : ''} onClick={() => fam({ lifeMode: 'shift' })}>Shift each subject back</button>
          <button role="radio" aria-checked={s.family.lifeMode === 'stack'} className={s.family.lifeMode === 'stack' ? 'on' : ''} onClick={() => fam({ lifeMode: 'stack' })}>Double up next day</button>
        </div>
        <p className="hint">{s.family.lifeMode === 'shift' ? 'Unfinished lessons slide to that subject\'s next day and everything behind them follows in order. No day doubles up and other subjects stay put' : 'Unfinished lessons land on the next school day on top of what is already there. The rest of the plan does not move'}</p>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="hint">{me ? 'It belongs to you. The plan is saved in your account and on this device. Photos of work and book covers stay only on the device that took them, and the full backup includes them' : `Everything is saved on this device and belongs to you. Nothing is sent to ${BRAND.cards ? 'Northridge' : 'us'}. Take a backup now and then, and use it to move to another device`}</p>
        <div className="btn-wrap">
          <button className="btn" onClick={exportAttendance}>Attendance CSV</button>
          <button className="btn" onClick={exportLessons}>Completed lessons CSV</button>
          <button className="btn" onClick={exportBooks}>Books and trips CSV</button>
          <a className="btn" href="#print">PDF pages in Print Studio</a>
        </div>
        <div className="btn-wrap">
          <button className="btn primary" onClick={backup}>Download full backup</button>
          <button className="btn" onClick={() => fileRef.current.click()}>Restore from backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
          <button className="btn danger" onClick={() => setConfirmReset(true)}>Erase everything</button>
        </div>
      </section>

      {BRAND.cards && NORTHRIDGE_LINKS.length > 0 && (
        <section className="card quiet">
          <label className="switch-row"><input type="checkbox" checked={s.family.showLinks} onChange={(e) => fam({ showLinks: e.target.checked })} /> Show Northridge links and suggestions</label>
          {s.family.showLinks && <ul className="links">{NORTHRIDGE_LINKS.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.label}</a></li>)}</ul>}
        </section>
      )}
      <p className="fine center">{BRAND.name}{BRAND.cards ? ', preview build' : ''}</p>
      {!BRAND.cards && <p className="fine center legal"><a href="./privacy.html" target="_blank" rel="noopener">Privacy</a><a href="./terms.html" target="_blank" rel="noopener">Terms</a></p>}

      {kidModal && <KidModal kid={kidModal === 'new' ? null : kidModal} onClose={() => setKidModal(null)} />}
      {subModal && <SubjectEditor {...subModal} onClose={() => setSubModal(null)} />}
      {confirmReset && (
        <Modal title={me ? 'Erase everything, everywhere' : 'Erase everything on this device'} onClose={() => setConfirmReset(false)}>
          <p>{me ? 'You are signed in, so this empties your family on every device, not only this one. It cannot be undone.' : 'This removes every child, lesson, record and photo saved in this browser. It cannot be undone.'} Download a backup first if you might want it back</p>
          <div className="modal-actions"><button className="btn" onClick={() => setConfirmReset(false)}>Keep my data</button><button className="btn danger" onClick={() => { clearPhotos().catch(() => {}); replaceState(blankState()); location.hash = '' }}>Erase everything</button></div>
        </Modal>
      )}
    </div>
  )
}
