import { useState } from 'react'
import { Avatar } from '../avatars.jsx'
import SampleModal from '../SampleModal.jsx'
import { attKey, attendanceDays, completeLoop, fmt, isHoliday, isSchoolDay, itemLabel, itemsFor, lifeHappened, loopToday, markPresent, nextSchoolDay, overdueFor, today, toggleItem, undo, undoLoop, update, useStore } from '../store.js'
import { Check, Icon, KidTabs, toast } from '../ui.jsx'
import { StartLesson } from './Lessons.jsx'

let rememberedKid = null

function Row({ checked, onToggle, subject, title, color, tag, onStart }) {
  return (
    <li className={`task ${checked ? 'done' : ''} ${onStart ? 'made' : ''}`}>
      <Check checked={checked} onChange={onToggle} label={`${subject} ${title}`.trim()} />
      <button className="task-text" onClick={onStart || onToggle} tabIndex={onStart ? 0 : -1} aria-hidden={onStart ? undefined : 'true'}>
        <span className="task-subject"><i style={{ background: color }} />{subject}{tag && <em>{tag}</em>}</span>
        {title && <span className="task-title">{title}</span>}
      </button>
      {onStart && !checked && <button className="btn small start-btn" onClick={onStart}><Icon name="play" size={16} /> Start</button>}
    </li>
  )
}

export default function Today() {
  const s = useStore()
  const date = today()
  const [kidId, setKidId] = useState(() => (s.kids.find((k) => k.id === rememberedKid) || s.kids[0])?.id)
  const [extra, setExtra] = useState(0)
  const [snap, setSnap] = useState(false)
  const [lessonItem, setLessonItem] = useState(null)
  const kid = s.kids.find((k) => k.id === kidId) || s.kids[0]
  if (!kid) return (<div className="page"><div className="empty"><h2>Add a child to get started</h2><a className="btn primary" href="#more">Open More</a></div></div>)
  rememberedKid = kid.id

  const items = itemsFor(s, kid.id, date)
  const overdue = overdueFor(s, kid.id, date)
  const school = isSchoolDay(s, date)
  const loopAll = loopToday(s, kid.id, date, extra)
  const loop = school ? loopAll : { done: loopAll.done, upcoming: loopAll.upcoming.slice(0, extra) }
  const holiday = isHoliday(s, date)
  const present = !!s.attendance[attKey(kid.id, date)]
  const days = attendanceDays(s, kid.id, s.family.yearStart, s.family.yearEnd).length
  const total = items.length + loop.done.length + loop.upcoming.length
  const doneCount = items.filter((i) => i.done).length + loop.done.length
  const openCount = items.filter((i) => !i.done).length + overdue.length
  const allDone = total > 0 && doneCount === total && overdue.length === 0

  function life(ids) {
    const moved = lifeHappened(ids, date)
    if (!moved) return toast('Nothing left to move. Today is clear')
    toast(`${moved} ${moved === 1 ? 'lesson' : 'lessons'} moved forward, starting ${fmt(nextSchoolDay(s, date), { weekday: 'long' })}`, { label: 'Undo', fn: undo })
  }

  return (
    <div className="page today">
      <header className="marble slim">
        <div className="label-plate">
          <p className="plate-kicker">{fmt(date, { weekday: 'long' })}</p>
          <h1>{fmt(date, { month: 'long', day: 'numeric' })}</h1>
        </div>
      </header>
      <KidTabs kids={s.kids} value={kid.id} onChange={(id) => { setKidId(id); setExtra(0) }} />

      <section className="today-head">
        <Avatar id={kid.avatar} size={56} />
        <div className="today-head-text">
          <h2>{kid.nick}</h2>
          <p>{total ? `${doneCount} of ${total} done` : holiday ? holiday.label || 'Day off' : school ? 'Nothing planned yet' : 'No school planned today'}</p>
        </div>
        <button className={`attend ${present ? 'on' : ''}`} aria-pressed={present} onClick={() => update((d) => markPresent(d, kid.id, date, !present))}>
          <span className="attend-dot" />{present ? 'Present' : 'Mark present'}<small>Day {days}{s.family.goalDays ? ` of ${s.family.goalDays}` : ''}</small>
        </button>
      </section>
      {total > 0 && <div className="progress" aria-hidden="true"><i style={{ width: `${(doneCount / total) * 100}%` }} /></div>}

      {overdue.length > 0 && (
        <section className="block">
          <h3>Left from earlier</h3>
          <ul className="tasks">{overdue.map((it) => { const l = itemLabel(s, it); return <Row key={it.id} checked={false} onToggle={() => toggleItem(it.id)} onStart={it.lessonId ? () => setLessonItem(it.id) : null} subject={l.subject} title={l.title} color={l.color} tag={fmt(it.date, { weekday: 'short', month: 'short', day: 'numeric' })} /> })}</ul>
        </section>
      )}

      {items.length > 0 && (
        <section className="block">
          {(overdue.length > 0 || loop.upcoming.length + loop.done.length > 0) && <h3>Today</h3>}
          <ul className="tasks">{items.map((it) => { const l = itemLabel(s, it); return <Row key={it.id} checked={it.done} onToggle={() => toggleItem(it.id)} onStart={it.lessonId ? () => setLessonItem(it.id) : null} subject={l.subject} title={l.title} color={l.color} tag={it.lessonId ? 'Lesson' : null} /> })}</ul>
        </section>
      )}

      {(loop.done.length > 0 || loop.upcoming.length > 0) && (
        <section className="block">
          <h3><Icon name="loop" size={16} /> From the loop</h3>
          <ul className="tasks">
            {loop.done.map((l) => <Row key={l.id} checked onToggle={() => undoLoop(l.id)} subject={l.name} title={l.title} color={s.subjects.find((x) => x.id === l.subjectId)?.color || '#888'} />)}
            {loop.upcoming.map((l, i) => <Row key={l.key} checked={false} onToggle={() => { if (i === 0) { completeLoop(kid.id, l.subjectId); setExtra((e) => Math.max(0, e - 1)) } else toast('Loop subjects go in order. Finish the one above first, or reorder the loop on Week') }} subject={l.name} title={l.title} color={l.color} tag={i === 0 ? 'Next up' : null} />)}
          </ul>
          {s.loop[kid.id]?.order.length > 0 && <button className="btn small ghost" onClick={() => setExtra((e) => e + 1)}><Icon name="plus" size={16} /> Do another loop subject</button>}
        </section>
      )}

      {total === 0 && overdue.length === 0 && (
        <div className="empty">
          <h2>{holiday ? 'Enjoy the day off' : school ? 'A wide open day' : 'No school today'}</h2>
          <p>{school ? 'Add subjects under More, or drag lessons onto today from Week' : 'Lessons pick back up on ' + fmt(nextSchoolDay(s, date), { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
      )}
      {allDone && <div className="all-done" role="status"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M14 25l7 7 14-16" /></svg><strong>All done for today</strong></div>}

      <div className="today-actions">
        <button className="btn life" onClick={() => life([kid.id])} disabled={openCount === 0}><Icon name="umbrella" /> <span>Life Happened<small>{openCount ? `Slide ${openCount} unfinished forward` : 'Nothing left to move'}</small></span></button>
        <button className="btn snap" onClick={() => setSnap(true)}><Icon name="camera" /> <span>Snap Work Sample<small>Save to the portfolio</small></span></button>
      </div>
      {s.kids.length > 1 && <button className="link-btn" onClick={() => life(s.kids.map((k) => k.id))}>Life happened for everyone today</button>}
      {snap && <SampleModal kidId={kid.id} onClose={() => setSnap(false)} />}
      {lessonItem && <StartLesson itemId={lessonItem} onClose={() => setLessonItem(null)} />}
      <a className="make-link" href="#lessons"><Icon name="lesson" size={18} /> Make a lesson from a page, a book, a quick check or any topic</a>
    </div>
  )
}
