import { useEffect, useRef, useState } from 'react'
import { NorthridgeAd } from '../ads.jsx'
import { Avatar } from '../avatars.jsx'
import { GRADES, SUBJECT_IDEAS, gradeLabel } from '../data.js'
import { LessonError, connected, getUsage, imageToSend, makeCheck, makeLesson, pdfToSend } from '../lessons/api.js'
import CoverTool from '../lessons/CoverTool.jsx'
import { CheckRunner, LessonDoc, LessonPlayer, scoreCheck } from '../lessons/LessonViews.jsx'
import { SAMPLE_CHECK, SAMPLE_CHECK_LESSON, SAMPLE_LESSON } from '../lessons/sample.js'
import { FEELINGS, approveLesson, deleteLesson, fmt, planLesson, saveDraft, today, undo, useStore } from '../store.js'
import { Field, Icon, KidTabs, Modal, toast } from '../ui.jsx'
import { printLesson } from './PrintStudio.jsx'

const WAYS = [
  { id: 'upload', name: 'From a page', blurb: 'Snap or upload a worksheet, workbook page or PDF', art: 'camera' },
  { id: 'check', name: 'Quick check', blurb: 'A 5 to 10 question check finds the gap, then a lesson on the weakest skill', art: 'check' },
  { id: 'book', name: 'From a book', blurb: 'Vocabulary, talk questions, an activity and a quiz for a chapter', art: 'book' },
  { id: 'own', name: 'Your own topic', blurb: 'Any topic, grade and time. Volcanoes, 3rd grade, 30 minutes', art: 'pencil' },
]
const MINUTES = [15, 20, 30, 45]
const centsText = (c) => (c == null ? '' : c < 0.01 ? `${(c * 100).toFixed(2)} cents` : `$${c.toFixed(3)}`)

function WayArt({ kind }) {
  const p = { camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z', check: 'M9 5h10M9 12h10M9 19h10M4 5l1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2', book: 'M4 5a2 2 0 012-2h5v17H6a2 2 0 00-2 2zM20 5a2 2 0 00-2-2h-5v17h5a2 2 0 012 2zM11 3v17M13 3v17', pencil: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4M4 20l2-6' }
  return <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p[kind]} /></svg>
}

function useUsage() {
  const [u, setU] = useState(null)
  const refresh = () => { if (connected()) getUsage().then(setU).catch(() => setU(null)) }
  useEffect(refresh, [])
  return [u, refresh]
}

// ---------- the four ways in ----------
function MakeForm({ way, onClose, onMade }) {
  const s = useStore()
  const [kidId, setKidId] = useState(s.kids[0]?.id)
  const kid = s.kids.find((k) => k.id === kidId) || s.kids[0]
  const [grade, setGrade] = useState(kid?.grade || '3')
  const kidSubjects = [...new Set(s.subjects.filter((x) => x.kidId === kid?.id).map((x) => x.name))]
  const subjectList = [...new Set([...kidSubjects, ...SUBJECT_IDEAS.map((x) => x.name)])]
  const [subject, setSubject] = useState(way === 'book' ? 'Reading' : way === 'check' ? (kidSubjects.find((x) => /math/i.test(x)) || 'Math') : '')
  const [minutes, setMinutes] = useState(30)
  const [topic, setTopic] = useState('')
  const [note, setNote] = useState('')
  const [book, setBook] = useState({ title: '', author: '', part: '' })
  const [count, setCount] = useState(8)
  const [pages, setPages] = useState([]) // { id, kind: image | pdf, blob, name, url, covered }
  const [cover, setCover] = useState(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [check, setCheck] = useState(null) // { questions, parentMessage, sample, cost }
  const [taking, setTaking] = useState(false)
  const [result, setResult] = useState(null)
  const camRef = useRef(); const fileRef = useRef()
  const live = connected()
  useEffect(() => () => pages.forEach((p) => p.url && URL.revokeObjectURL(p.url)), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (kid) setGrade(kid.grade || '3') }, [kidId]) // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = (e) => {
    const list = Array.from(e.target.files || []); e.target.value = ''
    const room = (way === 'book' ? 1 : 3) - pages.length
    if (list.length > room) toast(way === 'book' ? 'One page photo is enough for a book lesson' : 'Up to 3 pages at a time')
    setPages((p) => [...p, ...list.slice(0, Math.max(0, room)).map((f) => ({ id: Math.random().toString(36).slice(2), kind: f.type === 'application/pdf' ? 'pdf' : 'image', blob: f, name: f.name, url: f.type === 'application/pdf' ? null : URL.createObjectURL(f), covered: 0 }))])
  }
  // If a parent types a child's nickname into a box, it is swapped for "my child" before sending.
  const nickRx = s.kids.map((k) => k.nick.trim()).filter((n) => n.length > 1).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const scrub = (t) => (nickRx.length ? String(t).replace(new RegExp(`\\b(${nickRx.join('|')})('s)?\\b`, 'gi'), (m, n, poss) => (poss ? "my child's" : 'my child')) : String(t)).trim()
  const base = () => ({ grade, subject: scrub(subject), minutes, note: scrub(note) })
  const ready = way === 'own' ? topic.trim() : way === 'upload' ? pages.length > 0 : way === 'book' ? book.title.trim() : subject.trim()

  async function filesToSend() {
    const out = []
    for (const p of pages) out.push(p.kind === 'pdf' ? await pdfToSend(p.blob) : await imageToSend(p.blob))
    return out
  }
  async function go(sample = false) {
    setErr('')
    if (way === 'check') return startCheck(sample)
    const source = way === 'own' ? { label: topic.trim() } : way === 'book' ? { label: [book.title.trim(), book.part.trim()].filter(Boolean).join(', ') } : { label: pages.length === 1 ? (pages[0].kind === 'pdf' ? 'A PDF' : 'A photo of a page') : `${pages.length} pages` }
    if (sample) { onMade(saveDraft({ kidId: kid.id, grade, minutes, mode: way, lesson: { ...SAMPLE_LESSON }, source: { label: 'Sample lesson' }, sample: true })); return }
    setBusy('Writing the lesson. This takes about 20 seconds')
    try {
      const req = { mode: way, ...base() }
      if (way === 'own') req.topic = scrub(topic)
      if (way === 'book') req.book = { title: book.title.trim(), author: book.author.trim(), part: scrub(book.part) }
      if (pages.length) { setBusy('Getting the pages ready'); req.files = await filesToSend(); setBusy('Writing the lesson. This takes about 20 seconds') }
      const r = await makeLesson(req)
      if (r.lesson.status === 'unsuitable') { setErr(r.lesson.parentMessage || 'That topic is not one the lesson maker can teach. Try another'); setBusy(''); return }
      setPages([]) // the pages are not kept
      onMade(saveDraft({ kidId: kid.id, grade, minutes, mode: way, lesson: r.lesson, source, cost: r.cost, model: r.model }))
    } catch (e) { setErr(e instanceof LessonError ? e.message : 'Something went wrong. Try again in a minute'); setBusy('') }
  }
  async function startCheck(sample) {
    if (sample) { setCheck({ ...SAMPLE_CHECK, sample: true }); return }
    setBusy('Writing the quick check')
    try {
      const r = await makeCheck({ ...base(), count })
      if (r.status === 'unsuitable') { setErr(r.parentMessage || 'Pick another subject'); setBusy(''); return }
      setCheck({ questions: r.questions, parentMessage: r.parentMessage, cost: r.cost, model: r.model }); setBusy('')
    } catch (e) { setErr(e instanceof LessonError ? e.message : 'Something went wrong. Try again in a minute'); setBusy('') }
  }
  async function lessonFromCheck() {
    const sc = result
    const record = { subject: subject.trim(), right: sc.right, total: sc.total, skills: sc.skills, weakest: sc.weakest, date: today(), cost: check.cost ?? null }
    if (check.sample) { onMade(saveDraft({ kidId: kid.id, grade, minutes, mode: 'check', lesson: { ...SAMPLE_CHECK_LESSON }, source: { label: 'Sample quick check' }, sample: true, check: record })); return }
    setBusy(`Writing a lesson on ${sc.weakest}`); setErr('')
    try {
      const r = await makeLesson({ mode: 'check', ...base(), check: { skills: sc.skills, missed: sc.missed, weakest: sc.weakest } })
      onMade(saveDraft({ kidId: kid.id, grade, minutes, mode: 'check', lesson: r.lesson, source: { label: `Quick check, ${subject.trim()}` }, cost: Math.round(((r.cost || 0) + (check.cost || 0)) * 1e6) / 1e6, model: r.model, check: record }))
    } catch (e) { setErr(e instanceof LessonError ? e.message : 'Something went wrong. Try again in a minute'); setBusy('') }
  }

  const w = WAYS.find((x) => x.id === way)
  if (taking && check) return <CheckRunner kid={kid} questions={check.questions} onClose={() => setTaking(false)} onDone={(picks) => { setTaking(false); setResult(scoreCheck(check.questions, picks)) }} />
  return (
    <Modal title={w.name} onClose={onClose} wide>
      {result ? (
        <div className="check-result">
          <p className="big-score">{result.right} of {result.total} right</p>
          <ul className="skill-bars">{result.skills.map((k) => <li key={k.skill} className={k.skill === result.weakest ? 'weak' : ''}><span>{k.skill}</span><i><b style={{ width: `${(k.right / k.total) * 100}%` }} /></i><em>{k.right} of {k.total}</em></li>)}</ul>
          <p>{result.right === result.total ? `${kid.nick} got every one right. The lesson will stretch ${result.weakest} a step further` : <>The weakest skill is <b>{result.weakest}</b>. The lesson will reteach it, aimed at the mistakes</>}</p>
          {err && <p className="form-err" role="alert">{err}</p>}
          <div className="modal-actions"><button className="btn primary" disabled={!!busy} onClick={lessonFromCheck}>{busy || `Make the lesson on ${result.weakest}`}</button></div>
        </div>
      ) : check ? (
        <div>
          {check.sample && <p className="sample-flag">Sample quick check. The lesson maker is not switched on yet</p>}
          <p>{check.questions.length} questions are ready{check.parentMessage ? `. ${check.parentMessage.replace(/\.$/, '')}` : ''}</p>
          <details className="look-over"><summary>Look over the questions first</summary><ol>{check.questions.map((q, i) => <li key={i}>{q.question} <span className="hint">({q.skill})</span></li>)}</ol></details>
          <div className="modal-actions"><button className="btn primary" onClick={() => setTaking(true)}><Avatar id={kid.avatar} size={26} /> Hand it to {kid.nick}</button></div>
        </div>
      ) : (
        <div className="make-form">
          {!live && <p className="sample-flag">The lesson maker is not switched on yet. You can try the whole flow with a sample</p>}
          {s.kids.length > 1 && <div><span className="field-label">For</span><KidTabs kids={s.kids} value={kid.id} onChange={setKidId} /></div>}
          {way === 'upload' && (<>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={addFiles} />
            <input ref={fileRef} type="file" accept="image/*,application/pdf" multiple hidden onChange={addFiles} />
            <div className="snap-buttons"><button className="btn primary" onClick={() => camRef.current.click()}><Icon name="camera" /> Take a photo</button><button className="btn" onClick={() => fileRef.current.click()}>Upload a photo or PDF</button></div>
            {pages.length > 0 && <ul className="page-list">{pages.map((p) => <li key={p.id}>{p.url ? <img src={p.url} alt="" /> : <span className="pdf-tile">PDF</span>}<span className="page-name">{p.kind === 'pdf' ? p.name : p.covered ? `${p.covered} covered` : 'Photo'}</span>{p.kind === 'image' && <button className="btn small" onClick={() => setCover(p)}>Cover a name</button>}<button className="icon-btn" aria-label="Remove page" onClick={() => setPages((x) => x.filter((y) => y.id !== p.id))}><Icon name="x" size={16} /></button></li>)}</ul>}
            <p className="hint">Cover any name on the page before sending. The page is only used to make this lesson and is not kept. Up to 3 pages, or a PDF of 10 pages or fewer</p>
          </>)}
          {way === 'book' && (<>
            <Field label="Book title"><input value={book.title} onChange={(e) => setBook({ ...book, title: e.target.value })} placeholder="Charlotte's Web" /></Field>
            <div className="row"><Field label="Author"><input value={book.author} onChange={(e) => setBook({ ...book, author: e.target.value })} placeholder="Optional" /></Field><Field label="Chapter or pages"><input value={book.part} onChange={(e) => setBook({ ...book, part: e.target.value })} placeholder="Chapter 3" /></Field></div>
            <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={addFiles} />
            {pages.length === 0 ? <button className="btn ghost" onClick={() => camRef.current.click()}><Icon name="camera" size={18} /> Snap a page too (optional)</button>
              : <ul className="page-list">{pages.map((p) => <li key={p.id}><img src={p.url} alt="" /><span className="page-name">{p.covered ? `${p.covered} covered` : 'Page photo'}</span><button className="btn small" onClick={() => setCover(p)}>Cover a name</button><button className="icon-btn" aria-label="Remove page" onClick={() => setPages([])}><Icon name="x" size={16} /></button></li>)}</ul>}
          </>)}
          {way === 'own' && <Field label="Topic"><textarea rows={2} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Volcanoes, telling time to five minutes, the water cycle, Ancient Egypt" /></Field>}
          <div className="row">
            <Field label="Grade"><select value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)}</option>)}</select></Field>
            <Field label={way === 'check' ? 'Subject' : 'Subject (optional)'}><input list="lesson-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={way === 'check' ? 'Math' : 'Let the lesson decide'} /><datalist id="lesson-subjects">{subjectList.map((x) => <option key={x} value={x} />)}</datalist></Field>
          </div>
          {way === 'check' ? (
            <div><span className="field-label">Questions</span><div className="seg" role="radiogroup" aria-label="How many questions">{[5, 8, 10].map((n) => <button key={n} role="radio" aria-checked={count === n} className={count === n ? 'on' : ''} onClick={() => setCount(n)}>{n}</button>)}</div></div>
          ) : (
            <div><span className="field-label">Lesson time</span><div className="seg" role="radiogroup" aria-label="Lesson time">{MINUTES.map((n) => <button key={n} role="radio" aria-checked={minutes === n} className={minutes === n ? 'on' : ''} onClick={() => setMinutes(n)}>{n} min</button>)}</div></div>
          )}
          {way !== 'own' && <Field label={way === 'check' ? 'Anything to focus on (optional)' : 'What should the lesson do (optional)'}><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={way === 'upload' ? 'Teach this page, or make more practice like it' : way === 'book' ? 'Focus on the characters' : 'Fractions and word problems'} /></Field>}
          <p className="hint privacy-line">Only the grade, subject and what you enter here are sent. {kid?.nick ? `${kid.nick}'s` : 'Your child\'s'} nickname and anything about them stay on this device</p>
          {err && <p className="form-err" role="alert">{err}</p>}
          <div className="modal-actions">
            {!live ? <button className="btn primary" onClick={() => go(true)}>{way === 'check' ? 'Try a sample quick check' : 'See a sample lesson'}</button>
              : <button className="btn primary" disabled={!ready || !!busy} onClick={() => go(false)}>{busy || (way === 'check' ? 'Make the quick check' : 'Make the lesson')}</button>}
          </div>
          {busy && <div className="busy-bar" aria-hidden="true"><i /></div>}
        </div>
      )}
      {cover && <CoverTool blob={cover.blob} onClose={() => setCover(null)} onDone={(blob, n) => { setPages((x) => x.map((p) => (p.id === cover.id ? { ...p, blob, url: URL.createObjectURL(blob), covered: p.covered + n } : p))); setCover(null) }} />}
    </Modal>
  )
}

// ---------- review and hand-off ----------
function ReviewModal({ id, onClose, onStart }) {
  const s = useStore()
  const rec = s.lessons.find((x) => x.id === id)
  const [kidId, setKidId] = useState(rec?.kidId)
  const [day, setDay] = useState(today())
  if (!rec) return null
  const kid = s.kids.find((k) => k.id === kidId) || s.kids[0]
  const planned = s.items.filter((it) => it.lessonId === rec.id && !it.done)
  const draft = rec.status === 'draft'
  const add = (date) => { planLesson(rec.id, kid.id, date); toast(`On ${kid.nick}'s list for ${date === today() ? 'today' : fmt(date, { weekday: 'long', month: 'short', day: 'numeric' })}`) }
  return (
    <Modal title={rec.lesson.title} onClose={onClose} wide>
      {rec.sample && <p className="sample-flag">Sample lesson. The lesson maker is not switched on yet</p>}
      {draft ? <p className="review-banner"><Icon name="edit" size={18} /> Look it over. {kid?.nick || 'Your child'} sees it only after you approve it</p>
        : <p className="review-banner ok"><Icon name="today" size={18} /> Approved{planned.length ? `. On the list for ${planned.map((it) => fmt(it.date, { weekday: 'short', month: 'short', day: 'numeric' })).join(', ')}` : ''}</p>}
      {rec.lesson.parentMessage && <p className="parent-msg">{rec.lesson.parentMessage}</p>}
      {rec.check && <p className="parent-msg">Quick check: {rec.check.right} of {rec.check.total} right. Weakest skill: {rec.check.weakest}</p>}
      <p className="lesson-meta">{[rec.lesson.subject, rec.lesson.skill, rec.source?.label].filter(Boolean).join(' · ')}</p>
      <LessonDoc lesson={rec.lesson} />
      <p className="fine">Made {fmt(rec.createdOn, { month: 'short', day: 'numeric' })}{rec.model ? ` with ${rec.model}` : ''}{rec.cost != null ? `. AI cost ${centsText(rec.cost)}` : ''}</p>
      <div className="review-actions">
        {draft ? (<>
          <button className="btn danger" onClick={() => { deleteLesson(rec.id); onClose(); toast('Lesson deleted', { label: 'Undo', fn: undo }) }}><Icon name="trash" size={18} /> Delete</button>
          <button className="btn" onClick={() => printLesson(rec.id)}><Icon name="print" size={18} /> Print</button>
          <button className="btn primary" onClick={() => { approveLesson(rec.id); toast('Approved. Now add it to a day') }}>Approve</button>
        </>) : (<>
          {s.kids.length > 1 && <div className="for-kid"><span className="field-label">For</span><KidTabs kids={s.kids} value={kid.id} onChange={setKidId} /></div>}
          <button className="btn primary" onClick={() => add(today())}><Icon name="plus" size={18} /> Add to {kid.nick}'s today</button>
          <div className="pick-day"><input type="date" aria-label="Another day" value={day} min={today()} onChange={(e) => setDay(e.target.value || today())} /><button className="btn" onClick={() => add(day)}>Add to that day</button></div>
          <button className="btn" onClick={() => printLesson(rec.id)}><Icon name="print" size={18} /> Print</button>
          <button className="btn" onClick={() => onStart(rec.id, kid.id)}>Start it now</button>
          <button className="btn danger" onClick={() => { deleteLesson(rec.id); onClose(); toast('Lesson deleted', { label: 'Undo', fn: undo }) }}><Icon name="trash" size={18} /></button>
        </>)}
      </div>
    </Modal>
  )
}

// Opening a lesson from Today or Week.
export function StartLesson({ itemId, onClose }) {
  const s = useStore()
  const it = s.items.find((x) => x.id === itemId)
  const rec = it && s.lessons.find((x) => x.id === it.lessonId)
  const kid = it && s.kids.find((k) => k.id === it.kidId)
  if (!rec || !kid) return null
  if (rec.status !== 'approved') return <Modal title="Not approved yet" onClose={onClose}><p>Approve this lesson under Lessons first</p></Modal>
  return <LessonPlayer rec={rec} kid={kid} itemId={it.id} onClose={onClose} />
}

let openOnLoad = null
export function openLessonReview(id) { openOnLoad = id; location.hash = '#lessons' }

export default function Lessons() {
  const s = useStore()
  const [way, setWay] = useState(null)
  const [review, setReview] = useState(() => { const x = openOnLoad; openOnLoad = null; return x })
  const [playing, setPlaying] = useState(null) // { id, kidId }
  const [usage, refresh] = useUsage()
  const drafts = s.lessons.filter((x) => x.status === 'draft')
  // A finished lesson moves to Done (it can still be opened there and added to another day).
  const ready = s.lessons.filter((x) => x.status === 'approved' && (s.items.some((it) => it.lessonId === x.id && !it.done) || !s.results.some((r) => r.lessonId === x.id)))
  const done = s.results.slice().sort((a, b) => (a.date < b.date ? 1 : -1))
  if (!s.kids.length) return <div className="page"><div className="empty"><h2>Add a child first</h2><a className="btn primary" href="#more">Open More</a></div></div>
  const playRec = playing && s.lessons.find((x) => x.id === playing.id)
  const playKid = playing && s.kids.find((k) => k.id === playing.kidId)
  const kidOf = (id) => s.kids.find((k) => k.id === id)
  return (
    <div className="page lessons">
      <header className="page-head"><h1>Make a Lesson</h1>
        {usage && <span className="usage-pill" title="Lessons made this month">{usage.lessons.used} of {usage.lessons.limit} this month</span>}
        {!connected() && <span className="usage-pill off">Sample mode</span>}
      </header>
      <p className="lede">Turn a worksheet, a book, a quick check or any topic into a ready to teach lesson. You look it over before your child sees it</p>
      <div className="way-cards">{WAYS.map((w) => <button key={w.id} className="way-card" onClick={() => setWay(w.id)}><WayArt kind={w.art} /><span><strong>{w.name}</strong><span>{w.blurb}</span></span></button>)}</div>

      {drafts.length > 0 && <section className="block"><h2>Waiting for your review</h2><ul className="lesson-list">{drafts.map((x) => <li key={x.id}><button onClick={() => setReview(x.id)}><Avatar id={kidOf(x.kidId)?.avatar} size={30} /><span><strong>{x.lesson.title}</strong><span>{[x.lesson.subject, x.source?.label, x.sample ? 'Sample' : ''].filter(Boolean).join(' · ')}</span></span><em className="tag-review">Review</em></button></li>)}</ul></section>}
      {ready.length > 0 && <section className="block"><h2>Ready to teach</h2><ul className="lesson-list">{ready.map((x) => { const plan = s.items.filter((it) => it.lessonId === x.id && !it.done); return <li key={x.id}><button onClick={() => setReview(x.id)}><Avatar id={kidOf(x.kidId)?.avatar} size={30} /><span><strong>{x.lesson.title}</strong><span>{[x.lesson.subject, plan.length ? `on the list ${fmt(plan[0].date, { weekday: 'short', month: 'short', day: 'numeric' })}` : 'not on a day yet'].join(' · ')}</span></span></button>{!plan.length && <button className="btn small" onClick={() => { planLesson(x.id, x.kidId, today()); toast(`On ${kidOf(x.kidId)?.nick}'s list for today`) }}>Add to today</button>}</li> })}</ul></section>}
      {done.length > 0 && <section className="block"><h2>Done</h2><ul className="lesson-list">{done.slice(0, 12).map((r) => { const x = s.lessons.find((l) => l.id === r.lessonId); return <li key={r.id}><button onClick={() => x && setReview(x.id)}><Avatar id={kidOf(r.kidId)?.avatar} size={30} /><span><strong>{x?.lesson.title || 'Removed lesson'}</strong><span>{fmt(r.date, { month: 'short', day: 'numeric' })} · check {r.right} of {r.total}{r.feel ? ` · ${FEELINGS[r.feel]}` : ''}</span></span></button></li> })}</ul></section>}
      {!drafts.length && !ready.length && !done.length && <p className="empty-line">Lessons you make show up here. Each one has a goal, a short teach section, practice, a check and an answer key, and prints cleanly</p>}

      <NorthridgeAd s={s} kind="paige" spot="make-a-lesson" />
      {way && <MakeForm way={way} onClose={() => setWay(null)} onMade={(id) => { setWay(null); setReview(id); refresh() }} />}
      {review && <ReviewModal id={review} onClose={() => setReview(null)} onStart={(id, kidId) => { setReview(null); setPlaying({ id, kidId, itemId: planLesson(id, kidId, today()) }) }} />}
      {playRec && playKid && <LessonPlayer rec={playRec} kid={playKid} itemId={playing.itemId} onClose={() => setPlaying(null)} />}
    </div>
  )
}
