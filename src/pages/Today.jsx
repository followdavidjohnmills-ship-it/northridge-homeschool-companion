import { useState } from 'react'
import { Avatar } from '../avatars.jsx'
import SampleModal from '../SampleModal.jsx'
import { DAY_NAMES, addDays, attKey, attendanceDays, completeLoop, fmt, isHoliday, isSchoolDay, itemLabel, itemsFor, lifeHappened, loopToday, markPresent, nextSchoolDay, overdueFor, today, toggleItem, undo, undoLoop, update, useStore, weekStart } from '../store.js'
import { Check, Icon, toast } from '../ui.jsx'
import { StartLesson } from './Lessons.jsx'

// Today, laid out like a page of a teacher's plan book: the whole family on one page, one ruled
// column per child. A child who finishes the day gets a gold star.

function Row({ checked, onToggle, subject, title, color, tag, onStart }) {
  return (
    <li className={`task ${checked ? 'done' : ''} ${onStart ? 'made' : ''}`} style={{ '--c': color }}>
      <Check checked={checked} onChange={onToggle} label={`${subject} ${title || ''}`.trim()} />
      <button className="task-text" onClick={onStart || onToggle} tabIndex={onStart ? 0 : -1} aria-hidden={onStart ? undefined : 'true'}>
        <span className="task-subject"><span className="task-name">{subject}</span>{tag && <em>{tag}</em>}</span>
        {title && <span className="task-title">{title}</span>}
      </button>
      {onStart && !checked && <button className="btn small start-btn" onClick={onStart}><Icon name="play" size={16} /> Start</button>}
    </li>
  )
}

function Star() {
  return (
    <svg className="gold-star" viewBox="0 0 64 64" role="img" aria-label="Gold star, all done today">
      <path d="M32.0 6.0 L39.3 23.9 L58.6 25.3 L43.9 37.9 L48.5 56.7 L32.0 46.5 L15.5 56.7 L20.1 37.9 L5.4 25.3 L24.7 23.9Z" />
    </svg>
  )
}

// This week's school days across the top: a filled box for a finished day, a part-filled one for a
// day with work left, today outlined.
function WeekStrip({ s, date }) {
  const start = weekStart(date)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => isSchoolDay(s, d) || d === date)
  return (
    <ol className="week-strip" aria-label="This week">
      {days.map((d) => {
        let total = 0; let done = 0
        s.kids.forEach((k) => { const its = itemsFor(s, k.id, d); total += its.length; done += its.filter((i) => i.done).length })
        const p = total ? done / total : 0
        const state = d === date ? 'is-today' : d < date ? (total && done === total ? 'is-full' : 'is-past') : 'is-ahead'
        const label = `${fmt(d, { weekday: 'long' })}: ${total ? `${done} of ${total} done` : 'nothing planned'}`
        return (
          <li key={d} className={state} style={{ '--p': p }} aria-label={label} title={label}>
            <span>{DAY_NAMES[new Date(`${d}T12:00`).getDay()]}</span>
            <b>{Number(d.slice(8))}</b>
            <i aria-hidden="true" />
          </li>
        )
      })}
    </ol>
  )
}

function tally(s, kidId, date, extra) {
  const items = itemsFor(s, kidId, date)
  const overdue = overdueFor(s, kidId, date)
  const school = isSchoolDay(s, date)
  const loopAll = loopToday(s, kidId, date, extra)
  const loop = school ? loopAll : { done: loopAll.done, upcoming: loopAll.upcoming.slice(0, extra) }
  const total = items.length + loop.done.length + loop.upcoming.length
  const doneCount = items.filter((i) => i.done).length + loop.done.length
  const openCount = items.filter((i) => !i.done).length + overdue.length
  return { items, overdue, school, loop, total, doneCount, openCount, allDone: total > 0 && doneCount === total && overdue.length === 0 }
}

function Lane({ s, kid, date, extra, setExtra, onSnap, onLesson, picked }) {
  const { items, overdue, school, loop, total, doneCount, openCount, allDone } = tally(s, kid.id, date, extra)
  const holiday = isHoliday(s, date)
  const present = !!s.attendance[attKey(kid.id, date)]
  const days = attendanceDays(s, kid.id, s.family.yearStart, s.family.yearEnd).length
  const status = allDone ? 'All done for today' : total ? `${doneCount} of ${total} done` : holiday ? holiday.label || 'Day off' : school ? 'Nothing planned yet' : 'No school today'

  function life() {
    const moved = lifeHappened([kid.id], date)
    if (!moved) return toast('Nothing left to move. Today is clear')
    toast(`${kid.nick}: ${moved} ${moved === 1 ? 'lesson' : 'lessons'} moved to ${fmt(nextSchoolDay(s, date), { weekday: 'long' })}`, { label: 'Undo', fn: undo })
  }
  const row = (it, tag) => { const l = itemLabel(s, it); return <Row key={it.id} checked={!!it.done} onToggle={() => toggleItem(it.id)} onStart={it.lessonId ? () => onLesson(it.id) : null} subject={l.subject} title={l.title} color={l.color} tag={tag} /> }
  const groups = [overdue.length > 0, items.length > 0, loop.done.length + loop.upcoming.length > 0].filter(Boolean).length

  return (
    <section className={`lane ${allDone ? 'is-done' : ''} ${picked ? 'is-picked' : ''}`} aria-labelledby={`lane-${kid.id}`}>
      <header className="lane-head">
        <Avatar id={kid.avatar} size={52} />
        <div className="lane-name">
          <h2 id={`lane-${kid.id}`}>{kid.nick}</h2>
          <p className="lane-status" aria-live="polite">{status}</p>
        </div>
        {allDone && <Star />}
        <button className={`stamp ${present ? 'on' : ''}`} aria-pressed={present} onClick={() => update((d) => markPresent(d, kid.id, date, !present))}>
          <span>{present ? 'Present' : 'Mark present'}</span>
          <small>Day {days}{s.family.goalDays ? ` of ${s.family.goalDays}` : ''}</small>
        </button>
      </header>
      {total > 0 && <div className="meter" aria-hidden="true"><i style={{ transform: `scaleX(${doneCount / total})` }} /></div>}

      {overdue.length > 0 && (
        <div className="lane-group">
          <h3>Left from earlier</h3>
          <ul className="tasks">{overdue.map((it) => row(it, fmt(it.date, { weekday: 'short', month: 'short', day: 'numeric' })))}</ul>
        </div>
      )}
      {items.length > 0 && (
        <div className="lane-group">
          {groups > 1 && <h3>Today</h3>}
          <ul className="tasks">{items.map((it) => row(it, it.lessonId ? 'Made lesson' : null))}</ul>
        </div>
      )}
      {(loop.done.length > 0 || loop.upcoming.length > 0) && (
        <div className="lane-group">
          <h3><Icon name="loop" size={16} /> From the loop</h3>
          <ul className="tasks">
            {loop.done.map((l) => <Row key={l.id} checked onToggle={() => undoLoop(l.id)} subject={l.name} title={l.title} color={s.subjects.find((x) => x.id === l.subjectId)?.color || '#888'} />)}
            {loop.upcoming.map((l, i) => <Row key={l.key} checked={false} onToggle={() => { if (i === 0) { completeLoop(kid.id, l.subjectId); setExtra(Math.max(0, extra - 1)) } else toast('Loop subjects go in order. Finish the one above first, or reorder the loop on Week') }} subject={l.name} title={l.title} color={l.color} tag={i === 0 ? 'Next up' : null} />)}
          </ul>
          {s.loop[kid.id]?.order.length > 0 && <button className="lane-more" onClick={() => setExtra(extra + 1)}><Icon name="plus" size={16} /> Do another loop subject</button>}
        </div>
      )}
      {total === 0 && overdue.length === 0 && (
        <div className="lane-empty">
          <strong>{holiday ? 'Enjoy the day off' : school ? 'A wide open day' : 'No school today'}</strong>
          <span>{school ? 'Add subjects under More, or drag lessons onto today from Week' : `Lessons pick back up ${fmt(nextSchoolDay(s, date), { weekday: 'long', month: 'long', day: 'numeric' })}`}</span>
        </div>
      )}

      <footer className="lane-foot">
        <button className="lane-act life" onClick={life} disabled={openCount === 0} title={openCount ? `Move ${openCount} unfinished to the next school day` : 'Nothing left to move'}>
          <Icon name="umbrella" size={18} /> Life happened
        </button>
        <button className="lane-act" onClick={onSnap}><Icon name="camera" size={18} /> Snap work</button>
      </footer>
    </section>
  )
}

let rememberedKid = null

export default function Today() {
  const s = useStore()
  const date = today()
  const [kidId, setKidId] = useState(() => (s.kids.find((k) => k.id === rememberedKid) || s.kids[0])?.id)
  const [extra, setExtra] = useState({})
  const [snapKid, setSnapKid] = useState(null)
  const [lessonItem, setLessonItem] = useState(null)
  if (!s.kids.length) return (<div className="page"><div className="empty"><h2>Add a child to get started</h2><a className="btn primary" href="#more">Open More</a></div></div>)
  const picked = (s.kids.find((k) => k.id === kidId) || s.kids[0]).id
  rememberedKid = picked

  function lifeAll() {
    const moved = lifeHappened(s.kids.map((k) => k.id), date)
    if (!moved) return toast('Nothing left to move. Today is clear')
    toast(`${moved} ${moved === 1 ? 'lesson' : 'lessons'} moved to ${fmt(nextSchoolDay(s, date), { weekday: 'long' })}`, { label: 'Undo', fn: undo })
  }

  return (
    <div className={`page today kids-${Math.min(s.kids.length, 3)}`}>
      <header className="day-head">
        <div className="day-title">
          <p>{fmt(date, { weekday: 'long' })}</p>
          <h1>{fmt(date, { month: 'long', day: 'numeric' })}</h1>
        </div>
        <WeekStrip s={s} date={date} />
      </header>

      {s.kids.length > 1 && (
        <div className="lane-tabs kid-tabs" role="group" aria-label="Show one child">
          {s.kids.map((k) => { const t = tally(s, k.id, date, extra[k.id] || 0); return (
            <button key={k.id} className={k.id === picked ? 'on' : ''} aria-pressed={k.id === picked} onClick={() => setKidId(k.id)}>
              <Avatar id={k.avatar} size={30} />{k.nick}{t.total > 0 && <small className={t.allDone ? 'all' : ''}>{t.allDone ? 'Done' : `${t.doneCount}/${t.total}`}</small>}
            </button>) })}
        </div>
      )}

      <div className="lanes">
        {s.kids.map((k) => (
          <Lane key={k.id} picked={k.id === picked} s={s} kid={k} date={date} extra={extra[k.id] || 0} setExtra={(n) => setExtra((e) => ({ ...e, [k.id]: n }))} onSnap={() => setSnapKid(k.id)} onLesson={setLessonItem} />
        ))}
      </div>

      <div className="today-foot">
        {s.kids.length > 1 && <button className="btn" onClick={lifeAll}><Icon name="umbrella" size={18} /> Life happened for everyone</button>}
        <a className="btn" href="#lessons"><Icon name="lesson" size={18} /> Make a lesson</a>
        <a className="btn" href="#print"><Icon name="print" size={18} /> Print a checklist</a>
      </div>
      {snapKid && <SampleModal kidId={snapKid} onClose={() => setSnapKid(null)} />}
      {lessonItem && <StartLesson itemId={lessonItem} onClose={() => setLessonItem(null)} />}
    </div>
  )
}
