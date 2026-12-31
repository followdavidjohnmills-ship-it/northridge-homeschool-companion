import { useEffect, useState } from 'react'
import { Avatar } from '../avatars.jsx'
import SampleModal from '../SampleModal.jsx'
import { NorthridgeAd } from '../ads.jsx'
import { OWN } from '../brand.js'
import { connected } from '../lessons/api.js'
import { ChoreRow } from './Rewards.jsx'
import { DAY_NAMES, DAY_START, GAP_MIN, addDays, attKey, attendanceDays, choresFor, clock, completeLoop, dayPlan, fmt, isHoliday, isSchoolDay, itemLabel, lifeHappened, markPresent, nextSchoolDay, overdueFor, setLessonTime, toHHMM, toMin, today, toggleItem, undo, undoLoop, update, useStore, weekStart } from '../store.js'
import { Check, Field, Icon, Modal, toast } from '../ui.jsx'
import { StartLesson } from './Lessons.jsx'

// Today as a day schedule: every child side by side by time of day, like a calendar, with a red
// line for now. Tap a lesson to change its time; tap the circle to check it off.
const HOUR = 120 // pixels for one hour
const LENGTHS = [15, 20, 30, 45, 60, 90, 120]
const lengthLabel = (m) => (m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`)

function useNow() {
  const get = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
  const [now, setNow] = useState(get)
  useEffect(() => { const t = setInterval(() => setNow(get()), 30000); return () => clearInterval(t) }, [])
  return now
}

function Block({ e, top, height, onOpen, onCheck, onStart }) {
  const short = height < 58
  return (
    <div className={`blk task ${e.done ? 'done' : ''} ${short ? 'short' : ''} ${e.lessonId && !e.done ? 'made' : ''}`} style={{ top, height, '--c': e.color }} data-time={`${clock(e.start)} to ${clock(e.start + e.mins)}`}>
      <button className="blk-open" onClick={onOpen} aria-label={`${e.subject}${e.title ? `, ${e.title}` : ''}, ${clock(e.start, true)} to ${clock(e.start + e.mins, true)}. Open to change the time`} />
      <div className="blk-text" aria-hidden="true">
        <b>{e.subject}</b>
        {e.title && <span className="blk-title">{e.title}</span>}
        {!short && <span className="blk-time">{clock(e.start)} to {clock(e.start + e.mins)}</span>}
      </div>
      <Check checked={e.done} onChange={onCheck} label={`${e.subject} ${e.title || ''}`.trim()} />
      {e.lessonId && !e.done && <button className="start-btn" onClick={onStart}><Icon name="play" size={13} /> Start</button>}
    </div>
  )
}

function LessonSheet({ e, kid, date, onClose, onCheck, onStart }) {
  const [time, setTime] = useState(toHHMM(e.start))
  const [mins, setMins] = useState(e.mins)
  const subjectOnly = e.loop && !e.itemId
  const [every, setEvery] = useState(subjectOnly)
  const daily = every || subjectOnly
  function save() {
    setLessonTime({ itemId: e.itemId, subjectId: e.subjectId, time, mins: Number(mins), everyDay: daily })
    toast(daily ? `${e.subject} is at ${clock(toMin(time), true)} every day` : `${e.subject} moved to ${clock(toMin(time), true)}`)
    onClose()
  }
  function inOrder() {
    setLessonTime({ itemId: e.itemId, subjectId: e.subjectId, time: null, mins: Number(mins), everyDay: daily })
    toast(`${e.subject} is back in order`)
    onClose()
  }
  return (
    <Modal title={e.subject} onClose={onClose}>
      <p className="sheet-sub">{kid.nick}, {fmt(date, { weekday: 'long', month: 'long', day: 'numeric' })}{e.title ? `. ${e.title}` : ''}</p>
      <div className="sheet-acts">
        {e.lessonId && !e.done && <button className="btn primary" onClick={() => { onClose(); onStart() }}><Icon name="play" size={18} /> Start lesson</button>}
        <button className="btn" onClick={() => { onCheck(); onClose() }} disabled={e.loop && !e.done && !e.next}>{e.done ? 'Mark not done' : 'Mark done'}</button>
      </div>
      {e.loop && !e.done && !e.next && <p className="hint">Loop subjects go in order. Finish the one before it first</p>}
      <div className="row">
        <Field label="Starts at"><input type="time" value={time} step="300" onChange={(ev) => ev.target.value && setTime(ev.target.value)} /></Field>
        <Field label="How long"><select value={mins} onChange={(ev) => setMins(Number(ev.target.value))}>{[...new Set([...LENGTHS, e.mins])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{lengthLabel(m)}</option>)}</select></Field>
      </div>
      {e.subjectId && !subjectOnly && <label className="switch-row"><input type="checkbox" checked={every} onChange={(ev) => setEvery(ev.target.checked)} /> Same time every day for {e.subject}</label>}
      {subjectOnly && <p className="hint">Loop subjects keep one time for every day they come up</p>}
      <div className="sheet-acts">
        <button className="btn primary" onClick={save}>Save time</button>
        {e.pin && <button className="btn ghost" onClick={inOrder}>Put it back in order</button>}
      </div>
    </Modal>
  )
}

function StartSheet({ s, onClose }) {
  const [time, setTime] = useState(toHHMM(toMin(s.family.dayStart || DAY_START)))
  const [gap, setGap] = useState(s.family.gapMin ?? GAP_MIN)
  return (
    <Modal title="School day" onClose={onClose}>
      <p className="sheet-sub">Lessons fall in order from this time. A lesson you set a time for stays put</p>
      <div className="row">
        <Field label="School starts at"><input type="time" value={time} step="300" onChange={(e) => e.target.value && setTime(e.target.value)} /></Field>
        <Field label="Break between lessons"><select value={gap} onChange={(e) => setGap(Number(e.target.value))}>{[0, 5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m ? `${m} minutes` : 'No break'}</option>)}</select></Field>
      </div>
      <div className="sheet-acts"><button className="btn primary" onClick={() => { update((d) => { d.family.dayStart = time; d.family.gapMin = gap }); toast(`School starts at ${clock(toMin(time), true)}`); onClose() }}>Save</button></div>
    </Modal>
  )
}

export function WhoSheet({ kind, kids, onPick, onClose }) {
  const title = { life: 'Life happened', loop: 'Another loop subject' }[kind]
  const sub = { life: 'Unfinished lessons slide forward to the next school day. Who is this for?', loop: 'Who is doing another one?' }[kind]
  return (
    <Modal title={title} onClose={onClose}>
      <p className="sheet-sub">{sub}</p>
      <div className="who-list">
        {kids.map((k) => <button key={k.id} className="btn" onClick={() => onPick([k.id])}><Avatar id={k.avatar} size={30} /> {k.nick}</button>)}
        {kind === 'life' && kids.length > 1 && <button className="btn" onClick={() => onPick(kids.map((k) => k.id))}><Icon name="users" size={20} /> Everyone</button>}
      </div>
    </Modal>
  )
}

export default function Today({ date, setDate }) {
  const s = useStore()
  const now = useNow()
  const [extra, setExtra] = useState({})
  const [open, setOpen] = useState(null) // { key, kidId }
  const [who, setWho] = useState(null)
  const [startSheet, setStartSheet] = useState(false)
  const [snapKid, setSnapKid] = useState(null)
  const [lessonItem, setLessonItem] = useState(null)
  if (!s.kids.length) return (<div className="page"><div className="empty"><h2>Add a child to get started</h2><a className="btn primary" href="#more">Open More</a></div></div>)

  const isToday = date === today()
  const school = isSchoolDay(s, date)
  const holiday = isHoliday(s, date)
  const plans = s.kids.map((k) => {
    const entries = dayPlan(s, k.id, date, extra[k.id] || 0)
    const overdue = isToday ? overdueFor(s, k.id, date) : []
    return { kid: k, entries, overdue, done: entries.filter((e) => e.done).length, open: entries.filter((e) => !e.done && !e.loop).length + overdue.length }
  })
  const all = plans.flatMap((p) => p.entries)
  const dayStart = toMin(s.family.dayStart)
  const lo = Math.floor(Math.min(dayStart, ...all.map((e) => e.start)) / 60) * 60
  const hi = Math.ceil(Math.max(dayStart + 240, ...all.map((e) => e.start + e.mins)) / 60) * 60
  const y = (m) => ((m - lo) * HOUR) / 60
  const hours = []; for (let h = lo; h <= hi; h += 60) hours.push(h)
  const overdue = plans.flatMap((p) => p.overdue.map((it) => ({ it, kid: p.kid })))
  const hasLoop = isToday && s.kids.some((k) => s.loop[k.id]?.order.length)
  const chores = s.kids.map((k) => ({ kid: k, list: choresFor(s, k.id, date) })).filter((x) => x.list.length)
  const anyOpen = plans.some((p) => p.open > 0)
  const opened = open && plans.find((p) => p.kid.id === open.kidId)?.entries.find((e) => e.key === open.key)
  const start = weekStart(date)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => isSchoolDay(s, d) || d === date || d === today())

  function check(kidId, e) {
    if (e.kind === 'item') return toggleItem(e.itemId)
    if (e.kind === 'loopdone') return undoLoop(e.logId)
    if (!e.next) return toast('Loop subjects go in order. Finish the one before it first')
    completeLoop(kidId, e.subjectId)
    setExtra((x) => ({ ...x, [kidId]: Math.max(0, (x[kidId] || 0) - 1) }))
  }
  function life(ids) {
    const moved = lifeHappened(ids, date)
    if (!moved) return toast('Nothing left to move. Today is clear')
    toast(`${moved} ${moved === 1 ? 'lesson' : 'lessons'} moved forward, starting ${fmt(nextSchoolDay(s, date), { weekday: 'long' })}`, { label: 'Undo', fn: undo })
  }
  const pick = (kind, single) => (s.kids.length > 1 ? setWho(kind) : single([s.kids[0].id]))
  const doLife = (ids) => { setWho(null); life(ids) }
  const doLoop = (ids) => { setWho(null); setExtra((x) => ({ ...x, [ids[0]]: (x[ids[0]] || 0) + 1 })) }

  return (
    <div className={`page today kids-${Math.min(s.kids.length, 4)}`}>
      <header className="cal-head">
        <div>
          <p className="cal-dow">{fmt(date, { weekday: 'long' })}</p>
          <h1>{fmt(date, { month: 'long', day: 'numeric' })}</h1>
        </div>
        {!isToday && <button className="btn small" onClick={() => setDate(today())}>Back to today</button>}
      </header>
      <nav className="cal-days" aria-label="Pick a day">
        <button className="cal-step" aria-label="Last week" onClick={() => setDate(addDays(start, -7))}><Icon name="left" size={18} /></button>
        {days.map((d) => (
          <button key={d} className={`cal-day ${d === today() ? 'is-today' : ''} ${d === date ? 'on' : ''}`} aria-pressed={d === date} aria-label={fmt(d)} onClick={() => setDate(d)}>
            <span>{DAY_NAMES[new Date(`${d}T12:00`).getDay()]}</span><b>{Number(d.slice(8))}</b>
          </button>
        ))}
        <button className="cal-step" aria-label="Next week" onClick={() => setDate(addDays(start, 7))}><Icon name="right" size={18} /></button>
      </nav>

      {overdue.length > 0 && (
        <section className="late">
          <h3>Left from earlier</h3>
          <ul>
            {overdue.map(({ it, kid }) => { const l = itemLabel(s, it); return (
              <li key={it.id} style={{ '--c': l.color }}>
                <Avatar id={kid.avatar} size={26} />
                <span className="late-text"><b>{l.subject}</b> {l.title}<small>{kid.nick}, {fmt(it.date, { weekday: 'short', month: 'short', day: 'numeric' })}</small></span>
                {it.lessonId && <button className="start-btn" onClick={() => setLessonItem(it.id)}><Icon name="play" size={13} /> Start</button>}
                <Check checked={false} onChange={() => toggleItem(it.id)} label={`${l.subject} ${l.title}`} />
              </li>) })}
          </ul>
        </section>
      )}

      <div className="sched-scroll">
        <section className="sched tasks" style={{ '--hour': `${HOUR}px`, '--n': s.kids.length }} aria-label={`Schedule for ${fmt(date)}`}>
          <div className="sched-heads">
            <button className="sched-corner" onClick={() => setStartSheet(true)} aria-label={`School starts at ${clock(dayStart, true)}. Change`} title="When school starts"><Icon name="clock" size={17} /></button>
            {plans.map(({ kid, entries, done }) => {
              const present = !!s.attendance[attKey(kid.id, date)]
              const n = entries.length
              const dayN = attendanceDays(s, kid.id, s.family.yearStart, s.family.yearEnd).length
              return (
                <div className="sched-kid" key={kid.id}>
                  <div className="sched-kid-name"><Avatar id={kid.avatar} size={28} /><b>{kid.nick}</b></div>
                  <div className="sched-kid-meta">
                    <span className={n && done === n ? 'all' : ''}>{n ? (done === n ? 'All done' : `${done} of ${n} done`) : 'Nothing planned'}</span>
                    <button className={`present ${present ? 'on' : ''}`} aria-pressed={present} title={`Day ${dayN}${s.family.goalDays ? ` of ${s.family.goalDays}` : ''}`} onClick={() => update((d) => markPresent(d, kid.id, date, !present))}>{present ? <><Icon name="today" size={14} /> Present</> : 'Mark present'}</button>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="sched-body" style={{ height: y(hi) + 16 }}>
            {hours.map((h) => <div key={h} className="hr" style={{ top: y(h) }}><span>{clock(h)}</span></div>)}
            <div className="sched-gutter" aria-hidden="true" />
            {plans.map(({ kid, entries }) => (
              <div className="sched-col" key={kid.id}>
                {entries.map((e) => (
                  <Block key={e.key} e={e} top={y(e.start)} height={Math.max(44, (e.mins * HOUR) / 60 - 5)}
                    onOpen={() => setOpen({ key: e.key, kidId: kid.id })} onCheck={() => check(kid.id, e)} onStart={() => setLessonItem(e.itemId)} />
                ))}
              </div>
            ))}
            {isToday && now >= lo && now <= hi && <div className="now-line" style={{ top: y(now) }} role="img" aria-label={`Now, ${clock(now, true)}`} />}
            {all.length === 0 && (
              <div className="sched-empty">
                <strong>{holiday ? 'Enjoy the day off' : school ? 'Nothing planned yet' : 'No school this day'}</strong>
                <span>{school && !holiday ? 'Add subjects under More, or drag lessons onto this day from Week' : `Lessons pick back up ${fmt(nextSchoolDay(s, date), { weekday: 'long', month: 'long', day: 'numeric' })}`}</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {chores.length > 0 && (
        <section className="chores" aria-label="Chores">
          {chores.map(({ kid, list }) => (
            <div key={kid.id} className="chore-kid">
              <h3><Avatar id={kid.avatar} size={26} /> {kid.nick}'s chores</h3>
              {list.map((c) => <ChoreRow key={c.id} c={c} date={date} kidId={kid.id} />)}
            </div>
          ))}
        </section>
      )}

      <div className="cal-actions">
        {isToday && <button className="btn" onClick={() => pick('life', life)} disabled={!anyOpen} title={anyOpen ? 'Move unfinished lessons forward' : 'Nothing left to move'}><Icon name="umbrella" size={20} /> Life happened</button>}
        <button className="btn" onClick={() => setSnapKid(s.kids[0].id)}><Icon name="camera" size={20} /> Snap work</button>
        {hasLoop && <button className="btn" onClick={() => pick('loop', doLoop)}><Icon name="loop" size={20} /> Another loop subject</button>}
        {(!OWN || connected()) && <a className="btn" href="#lessons"><Icon name="lesson" size={20} /> Make a lesson</a>}
      </div>
      <NorthridgeAd s={s} kind="paige" spot="today" />

      {opened && <LessonSheet key={opened.key} e={opened} kid={s.kids.find((k) => k.id === open.kidId)} date={date} onClose={() => setOpen(null)} onCheck={() => check(open.kidId, opened)} onStart={() => setLessonItem(opened.itemId)} />}
      {who && <WhoSheet kind={who} kids={s.kids} onClose={() => setWho(null)} onPick={who === 'life' ? doLife : doLoop} />}
      {startSheet && <StartSheet s={s} onClose={() => setStartSheet(false)} />}
      {snapKid && <SampleModal kidId={snapKid} onClose={() => setSnapKid(null)} />}
      {lessonItem && <StartLesson itemId={lessonItem} onClose={() => setLessonItem(null)} />}
    </div>
  )
}
