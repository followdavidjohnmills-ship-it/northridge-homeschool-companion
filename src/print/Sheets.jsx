import { useEffect, useState } from 'react'
import { Avatar } from '../avatars.jsx'
import { BRAND } from '../brand.js'
import { gradeLabel } from '../data.js'
import { photoURL } from '../photos.js'
import { addDays, attKey, attendanceDays, attendanceHours, completedLog, dow, fmt, gradesFor, isHoliday, itemLabel, itemsFor, lessonTitle, letterFor, loopToday, parseDate, ymd } from '../store.js'
import { mathProblems } from './practice.js'

const short = (d) => fmt(d, { month: 'short', day: 'numeric' })
const longDate = (d) => fmt(d, { month: 'long', day: 'numeric', year: 'numeric' })
function Foot({ children }) { return <footer className="sheet-foot">{children || BRAND.name}</footer> }

// ---------- 1. Child's daily clipboard checklist ----------
export function ClipboardSheet({ s, kid, date, extras = 3 }) {
  const items = itemsFor(s, kid.id, date).filter((it) => !it.done || it.doneOn === date)
  const loop = loopToday(s, kid.id, date)
  const rows = [
    ...items.map((it) => { const l = itemLabel(s, it); return { key: it.id, a: l.subject, b: l.title || l.curriculum } }),
    ...loop.done.map((l) => ({ key: l.id, a: l.name, b: l.title })),
    ...loop.upcoming.map((l) => ({ key: l.key, a: l.name, b: l.title })),
  ]
  return (
    <article className="sheet clipboard">
      <header className="clip-head">
        <Avatar id={kid.avatar} size={84} />
        <div><h1>{kid.nick}'s List</h1><p>{fmt(date, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
      </header>
      <ul className="clip-list">
        {rows.map((r) => <li key={r.key}><span className="box" /><span className="clip-text"><strong>{r.a}</strong>{r.b && <span>{r.b}</span>}</span></li>)}
        {Array.from({ length: rows.length ? extras : 8 }).map((_, i) => <li key={`x${i}`}><span className="box" /><span className="clip-text blank" /></li>)}
      </ul>
      <div className="clip-bottom">
        <div><strong>Today I am proud of</strong><span className="write-line" /><span className="write-line" /></div>
        <div className="clip-read"><strong>Minutes I read</strong><span className="bubbles">{[10, 20, 30, 40, 50, 60].map((m) => <i key={m}>{m}</i>)}</span></div>
      </div>
      <Foot />
    </article>
  )
}

// ---------- 2. Weekly family fridge schedule ----------
export function FridgeSheet({ s, start }) {
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i)).filter((d) => s.family.schoolDays.includes(dow(d)) || s.items.some((it) => it.date === d))
  const groups = []
  for (let i = 0; i < s.kids.length; i += 4) groups.push(s.kids.slice(i, i + 4))
  return groups.map((kids, gi) => (
    <article className="sheet fridge" key={gi}>
      <header className="sheet-head"><h1>Our Week</h1><p>{short(start)} to {short(addDays(start, 6))}</p></header>
      <table className="fridge-table">
        <thead><tr><th className="day-h" />{kids.map((k) => <th key={k.id}><Avatar id={k.avatar} size={34} /><span>{k.nick}</span></th>)}</tr></thead>
        <tbody>
          {days.map((d) => { const h = isHoliday(s, d); return (
            <tr key={d}>
              <th className="day-h"><strong>{fmt(d, { weekday: 'short' })}</strong><span>{short(d)}</span></th>
              {h ? <td colSpan={kids.length} className="off-cell">{h.label || 'Day off'}</td> : kids.map((k) => (
                <td key={k.id}><ul>{itemsFor(s, k.id, d).map((it) => { const l = itemLabel(s, it); return <li key={it.id}><span className="box sm" /><span><b>{l.subject}</b>{l.title ? ` ${l.title}` : ''}</span></li> })}</ul></td>
              ))}
            </tr>) })}
          <tr className="loop-row">
            <th className="day-h"><strong>Loop</strong><span>in order</span></th>
            {kids.map((k) => { const L = s.loop[k.id]; const order = L ? L.order.map((_, i) => L.order[(L.next + i) % L.order.length]) : []; return (
              <td key={k.id}><ul>{order.map((id) => { const sub = s.subjects.find((x) => x.id === id); return sub ? <li key={id}><span className="box sm round" /><span><b>{sub.name}</b></span></li> : null })}</ul></td>) })}
          </tr>
        </tbody>
      </table>
      <Foot />
    </article>
  ))
}

// ---------- 3. Reading log and field trip log ----------
export function ReadingLogSheet({ s, kid, blank }) {
  const books = blank ? [] : s.books.filter((b) => b.kidId === kid.id).sort((a, b) => (a.date < b.date ? -1 : 1))
  const rows = Math.max(20, books.length + 4)
  return (
    <article className="sheet log">
      <header className="sheet-head with-avatar"><Avatar id={kid.avatar} size={52} /><div><h1>{kid.nick}'s Reading Log</h1><p>School year {s.family.yearStart.slice(0, 4)} to {s.family.yearEnd.slice(0, 4)}</p></div></header>
      <table className="log-table">
        <thead><tr><th style={{ width: '14%' }}>Date</th><th>Title</th><th style={{ width: '26%' }}>Author</th><th style={{ width: '13%' }}>Pages or minutes</th></tr></thead>
        <tbody>{Array.from({ length: rows }).map((_, i) => { const b = books[i]; return <tr key={i}><td>{b ? short(b.date) : ''}</td><td>{b?.title}</td><td>{b?.author}</td><td>{b?.amount}</td></tr> })}</tbody>
      </table>
      <Foot />
    </article>
  )
}
export function FieldTripSheet({ s, blank }) {
  const trips = blank ? [] : [...s.trips].sort((a, b) => (a.date < b.date ? -1 : 1))
  const rows = Math.max(9, trips.length + 3)
  return (
    <article className="sheet log">
      <header className="sheet-head"><h1>Field Trip Log</h1><p>School year {s.family.yearStart.slice(0, 4)} to {s.family.yearEnd.slice(0, 4)}</p></header>
      <table className="log-table tall">
        <thead><tr><th style={{ width: '13%' }}>Date</th><th style={{ width: '27%' }}>Where we went</th><th>What we saw and learned</th><th style={{ width: '18%' }}>Who came</th></tr></thead>
        <tbody>{Array.from({ length: rows }).map((_, i) => { const t = trips[i]; return <tr key={i}><td>{t ? short(t.date) : ''}</td><td>{t?.place}</td><td>{t?.notes}</td><td>{t ? (t.kids || []).map((id) => s.kids.find((k) => k.id === id)?.nick).filter(Boolean).join(', ') : ''}</td></tr> })}</tbody>
      </table>
      <Foot />
    </article>
  )
}

// ---------- 4. Attendance and portfolio summary ----------
function MiniMonth({ year, month, marked }) {
  const first = new Date(year, month, 1)
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => i + 1)]
  const count = cells.filter((d) => d && marked.has(ymd(new Date(year, month, d)))).length
  return (
    <div className="mini-month">
      <strong>{first.toLocaleDateString('en-US', { month: 'long' })} <span>{count}</span></strong>
      <div className="mm-grid">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <b key={i}>{d}</b>)}{cells.map((d, i) => <i key={i} className={d && marked.has(ymd(new Date(year, month, d))) ? 'on' : ''}>{d || ''}</i>)}</div>
    </div>
  )
}
function usePhotoURLs(ids) {
  const [urls, setUrls] = useState({})
  const key = ids.join(',')
  useEffect(() => { let live = true; Promise.all(ids.map(async (id) => [id, await photoURL(id).catch(() => null)])).then((pairs) => live && setUrls(Object.fromEntries(pairs))); return () => { live = false } }, [key])
  return urls
}
export function SummarySheet({ s, kid, from, to, showLog = true, showSamples = true, showCalendar = true }) {
  const days = attendanceDays(s, kid.id, from, to)
  const hours = attendanceHours(s, kid.id, from, to)
  const marked = new Set(days)
  const log = completedLog(s, kid.id, from, to)
  const books = s.books.filter((b) => b.kidId === kid.id && b.date >= from && b.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1))
  const trips = s.trips.filter((t) => (t.kids || []).includes(kid.id) && t.date >= from && t.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1))
  const samples = showSamples ? s.samples.filter((x) => x.kidId === kid.id && x.date >= from && x.date <= to).sort((a, b) => (a.subject + a.date < b.subject + b.date ? -1 : 1)) : []
  const urls = usePhotoURLs(samples.map((x) => x.id))
  const bySubject = {}
  log.forEach((e) => { const b = (bySubject[e.subject] ||= { count: 0, curriculum: e.curriculum, last: '' }); b.count++; if (e.title) b.last = e.title; if (e.curriculum) b.curriculum = e.curriculum })
  s.subjects.filter((x) => x.kidId === kid.id).forEach((x) => { bySubject[x.name] ||= { count: 0, curriculum: x.curriculum, last: '' } })
  const months = []
  for (let d = new Date(parseDate(from).getFullYear(), parseDate(from).getMonth(), 1); d <= parseDate(to); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push([d.getFullYear(), d.getMonth()])
  const byDate = {}
  log.forEach((e) => { (byDate[e.date] ||= []).push(e) })
  return (
    <>
      <article className="sheet summary">
        <header className="sheet-head with-avatar"><Avatar id={kid.avatar} size={52} />
          <div><h1>Attendance and Portfolio Summary</h1><p>{longDate(from)} to {longDate(to)}</p></div>
        </header>
        <div className="sum-id">
          <div><span>Student</span><b>{kid.nick}</b></div>
          <div><span>Grade level</span><b>{gradeLabel(kid.grade)}</b></div>
          <div><span>State</span><b>{s.family.state || ''}</b></div>
          <div className="wide"><span>Student legal name, written in by parent</span><b className="write-in" /></div>
        </div>
        <div className="sum-stats">
          <div><b>{days.length}</b><span>days of instruction{s.family.goalDays ? ` (family goal ${s.family.goalDays})` : ''}</span></div>
          {hours > 0 && <div><b>{Math.round(hours * 10) / 10}</b><span>hours logged</span></div>}
          <div><b>{log.length}</b><span>lessons and activities completed</span></div>
          <div><b>{books.length}</b><span>books read</span></div>
          <div><b>{trips.length}</b><span>field trips</span></div>
        </div>
        {showCalendar && (<><h2>Attendance record</h2><div className="mm-wrap">{months.slice(0, 12).map(([y, m]) => <MiniMonth key={`${y}-${m}`} year={y} month={m} marked={marked} />)}</div></>)}
        <h2>Subjects and materials</h2>
        <table className="log-table compact">
          <thead><tr><th>Subject</th><th>Curriculum or materials</th><th style={{ width: '14%' }}>Completed</th><th style={{ width: '26%' }}>Most recent lesson</th></tr></thead>
          <tbody>{Object.entries(bySubject).map(([name, b]) => <tr key={name}><td>{name}</td><td>{b.curriculum}</td><td>{b.count}</td><td>{b.last}</td></tr>)}</tbody>
        </table>
        {books.length > 0 && (<><h2>Reading materials by title</h2><ol className="sum-books">{books.map((b) => <li key={b.id}><i>{b.title}</i>{b.author ? `, ${b.author}` : ''} <span>{short(b.date)}</span></li>)}</ol></>)}
        {trips.length > 0 && (<><h2>Field trips</h2><ul className="sum-trips">{trips.map((t) => <li key={t.id}><b>{short(t.date)}</b> {t.place}{t.notes ? `. ${t.notes}` : ''}</li>)}</ul></>)}
        <div className="sum-sign"><div><span className="write-in" />Parent signature</div><div><span className="write-in" />Date</div></div>
        <p className="fine">Prepared by the parent from records kept during the school year. Homeschool requirements differ from state to state. Check your own state or scholarship program for what must be kept and submitted.</p>
        <Foot />
      </article>
      {showLog && log.length > 0 && (
        <article className="sheet summary">
          <header className="sheet-head"><h1>Log of Educational Activities</h1><p>{kid.nick}, {longDate(from)} to {longDate(to)}</p></header>
          <table className="log-table compact daily">
            <thead><tr><th style={{ width: '17%' }}>Date</th><th>Activities completed</th></tr></thead>
            <tbody>{Object.entries(byDate).map(([d, list]) => <tr key={d}><td>{fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}{s.attendance[attKey(kid.id, d)]?.hours ? ` (${s.attendance[attKey(kid.id, d)].hours} h)` : ''}</td><td>{list.map((e) => `${e.subject}${e.title ? ': ' + e.title : ''}`).join('; ')}</td></tr>)}</tbody>
          </table>
          <Foot />
        </article>
      )}
      {samples.length > 0 && Array.from({ length: Math.ceil(samples.length / 4) }).map((_, p) => (
        <article className="sheet summary" key={p}>
          <header className="sheet-head"><h1>Work Samples</h1><p>{kid.nick}, page {p + 1} of {Math.ceil(samples.length / 4)}</p></header>
          <div className="sample-grid">{samples.slice(p * 4, p * 4 + 4).map((x) => <figure key={x.id}>{urls[x.id] ? <img src={urls[x.id]} alt="" /> : <div className="img-wait" />}<figcaption><b>{x.subject}</b> {short(x.date)}{x.note ? `. ${x.note}` : ''}</figcaption></figure>)}</div>
          <Foot />
        </article>
      ))}
    </>
  )
}

// ---------- 5. Practice sheets ----------
export function PracticeHead({ title, sub, name }) {
  return (<header className="practice-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="name-lines"><span>Name <b>{name}</b></span><span>Date <b /></span></div></header>)
}
function Frac({ f }) { return <span className="frac"><span>{f[0]}</span><span>{f[1]}</span></span> }
export function MathSheet({ topic, grade, count, seed, name, answerKey }) {
  const probs = mathProblems({ topic, grade, count, seed })
  const flat = probs.some((p) => p.flat || p.frac)
  return (
    <>
      <article className="sheet practice">
        <PracticeHead title={topic} sub={`${count} problems`} name={name} />
        <ol className={`math-grid ${flat ? 'flat' : ''} ${grade <= 1 ? 'roomy' : ''}`}>
          {probs.map((p, i) => (
            <li key={i}><small>{i + 1}</small>
              {p.frac ? <span className="h-prob"><Frac f={p.frac[0]} /> {p.sym} <Frac f={p.frac[1]} /> =</span>
                : p.flat || (flat && !p.frac) ? <span className="h-prob">{p.a} {p.sym} {p.b} =</span>
                  : <span className="v-prob"><span>{p.a}</span><span><em>{p.sym}</em>{p.b}</span></span>}
            </li>
          ))}
        </ol>
        <div className="score-line"><span>Score <b /> out of {count}</span><span>Time <b /></span></div>
        <Foot />
      </article>
      {answerKey && (
        <article className="sheet practice">
          <PracticeHead title={`${topic} answer key`} sub="For the parent" name="" />
          <ol className="key-grid">{probs.map((p, i) => <li key={i}><small>{i + 1}</small>{p.ans}</li>)}</ol>
          <Foot />
        </article>
      )}
    </>
  )
}
export function CopyworkSheet({ text, grade, cursive, name, repeats }) {
  const size = grade <= 1 ? 'xl' : grade <= 3 ? 'lg' : 'md'
  return (
    <article className="sheet practice">
      <PracticeHead title="Copywork" sub="Copy the model in your best handwriting" name={name} />
      <div className={`copy ${size} ${cursive ? 'cursive' : ''}`}>
        {Array.from({ length: repeats }).map((_, i) => (
          <div className="copy-block" key={i}>
            <p className="model">{text}</p>
            {Array.from({ length: 1 + Math.ceil(text.length / (size === 'xl' ? 22 : size === 'lg' ? 34 : 60)) }).map((__, j) => <div className="guide" key={j} />)}
          </div>
        ))}
      </div>
      <Foot />
    </article>
  )
}
export function PromptSheet({ prompt, category, grade, name }) {
  const young = grade <= 2
  return (
    <article className="sheet practice">
      <PracticeHead title="Writing Prompt" sub={category} name={name} />
      <p className="prompt">{prompt}</p>
      {young && <div className="draw-box"><span>Draw it here</span></div>}
      <div className={`ruled ${young ? 'wide' : ''}`}>{Array.from({ length: young ? 7 : 19 }).map((_, i) => <div key={i} />)}</div>
      <Foot />
    </article>
  )
}

// ---------- Report card ----------
export function ReportSheet({ s, kid, from, to }) {
  const rows = gradesFor(s, kid.id, from, to)
  const hours = attendanceHours(s, kid.id, from, to)
  const books = s.books.filter((b) => b.kidId === kid.id && b.date >= from && b.date <= to).length
  return (
    <article className="sheet report">
      <header className="sheet-head with-avatar"><Avatar id={kid.avatar} size={60} /><div><h1>{kid.nick}'s Report Card</h1><p>{longDate(from)} to {longDate(to)}</p></div></header>
      <div className="sum-id"><div><strong>Student</strong><span className="write-in" /></div><div><strong>Grade</strong><span>{gradeLabel(kid.grade)}</span></div><div><strong>Taught by</strong><span className="write-in" /></div></div>
      <div className="sum-id"><div><strong>School days</strong><span>{attendanceDays(s, kid.id, from, to).length}</span></div><div><strong>Hours</strong><span>{hours ? Math.round(hours * 10) / 10 : 'Not logged'}</span></div><div><strong>Books finished</strong><span>{books}</span></div></div>
      <table className="log-table report-table">
        <thead><tr><th>Subject</th><th>Curriculum</th><th>Lessons</th><th>Scored</th><th>Average</th><th>Grade</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.subject}><td><b>{r.subject}</b></td><td>{r.curriculum}</td><td>{r.lessons}</td><td>{r.scores.length || ''}</td><td>{r.avg === null ? '' : `${r.avg}%`}</td><td><b>{r.avg === null ? '' : letterFor(r.avg)}</b></td></tr>)}</tbody>
      </table>
      {!rows.length && <p>No finished lessons in these dates</p>}
      <h2>Comments</h2><span className="write-line" /><span className="write-line" /><span className="write-line" />
      <div className="sum-id" style={{ marginTop: 26 }}><div><strong>Signed</strong><span className="write-in" /></div><div><strong>Date</strong><span className="write-in" /></div></div>
      <Foot>{BRAND.name}. A is 90 and up, B is 80, C is 70, D is 60</Foot>
    </article>
  )
}
