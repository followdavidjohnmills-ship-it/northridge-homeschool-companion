import { useEffect, useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { Avatar } from '../avatars.jsx'
import { NorthridgeAd } from '../ads.jsx'
import { BookJacket, Photo, SubjectArt } from '../covers.jsx'
import SampleModal from '../SampleModal.jsx'
import { DAY_NAMES, addDays, approve, boardFor, coinBalance, dow, flipCard, fmt, isHoliday, isSchoolDay, lifeHappened, nextSchoolDay, saveScore, saveSteps, sendBack, setPending, setTimer, timerSecs, tintOf, today, undo, update, useStore, weekStart } from '../store.js'
import { Check, Field, Icon, Modal, toast } from '../ui.jsx'
import { StartLesson } from './Lessons.jsx'
import { useKidMode } from '../kidmode.js'
import { Climb, Coins } from './Rewards.jsx'
import { WhoSheet } from './Today.jsx'

const COLS = [['todo', 'To do'], ['doing', 'Doing'], ['done', 'Done']]
const PARTS = [['morning', 'Morning', 'sun'], ['afternoon', 'Afternoon', 'cloud'], ['evening', 'Evening', 'moon']]
const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`

// Counts down from the lesson's length, then counts the extra time. Chores just count up.
function Clock({ e }) {
  const [, tick] = useState(0)
  const running = !!e.timer?.at
  useEffect(() => { if (!running) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [running])
  const used = timerSecs(e.timer)
  const left = e.mins * 60 - used
  return <span className={`tclock ${e.mins && left < 0 ? 'over' : ''}`}>{!e.mins ? mmss(used) : left >= 0 ? mmss(left) : `+${mmss(-left)}`}</span>
}

function Picture({ e }) {
  if (e.type === 'chore') return null
  if (e.type === 'read') return <span className="card-pic book"><BookJacket book={e.book} /></span>
  return <span className="card-pic"><Photo id={e.cover}><SubjectArt name={e.subject} /></Photo></span>
}

function Card({ s, e, kid, act, onOpen, overlay = false }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `${kid.id}~${e.id}`, disabled: overlay })
  const t = tintOf(s, kid)
  const spent = timerSecs(e.timer)
  const stepsDone = e.steps.filter((x) => x.done).length
  const drag = overlay ? {} : { ref: setNodeRef, ...listeners }
  return (
    <article {...drag} className={`bcard ${e.status} t-${e.type} ${isDragging ? 'ghosted' : ''} ${overlay ? 'overlay' : ''}`} style={{ '--tint': t.bg, '--deep': t.deep }} data-card={e.id}>
      <header><Avatar id={kid.avatar} size={24} /><b>{kid.nick}</b><Check checked={e.done} onChange={() => act(e, e.done ? 'todo' : 'done')} label={`${kid.nick}, ${e.subject} ${e.title}`.trim()} /></header>
      <button className="bcard-main" onClick={onOpen} {...(overlay ? {} : attributes)} role="button">
        <Picture e={e} />
        <strong>{e.subject}</strong>
        {e.title && <span>{e.title}</span>}
        {e.curriculum && <span className="cur">{e.curriculum}</span>}
        {e.pending && <em className="wait">Waiting for an OK</em>}
        {e.score !== null && e.score !== undefined && <em>{e.score}%</em>}
        {e.late && <em>From {fmt(e.late, { weekday: 'long' })}</em>}
        {e.loop && !e.done && <em>Loop, {e.next ? 'next up' : 'after that'}</em>}
        {e.type === 'chore' && e.next && <em>{s.kids.find((k) => k.id === e.next)?.nick} next week</em>}
        {e.steps.length > 0 && <span className="mini-steps">{e.steps.slice(0, 2).map((x, i) => <span key={i} className={x.done ? 'on' : ''}>{x.t}</span>)}<b>{stepsDone} of {e.steps.length}</b></span>}
      </button>
      <footer>
        <Coins n={e.coins} />
        {e.status === 'todo' && <button className="tbtn" onClick={() => act(e, 'doing')} aria-label={`Start ${e.subject}`}><Icon name="play" size={15} />{e.mins ? <span>{e.mins}m</span> : null}</button>}
        {e.status === 'doing' && <button className={`tbtn run ${e.timer?.at ? '' : 'paused'}`} onClick={() => act(e, e.timer?.at ? 'pause' : 'doing')} aria-label={e.timer?.at ? `Pause ${e.subject}` : `Keep going with ${e.subject}`}><Icon name={e.timer?.at ? 'pause' : 'play'} size={14} /><Clock e={e} /></button>}
        {e.status === 'done' && spent > 59 && <span className="took">{Math.round(spent / 60)} min</span>}
      </footer>
    </article>
  )
}

function Column({ id, label, n, children }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <section ref={setNodeRef} className={`bcol ${id} ${isOver ? 'over' : ''}`} aria-label={label}>
      <header><i />{label}<b>{n}</b></header>
      {children}
    </section>
  )
}

function CardSheet({ s, e, kid, date, act, onClose, onStart }) {
  const child = useKidMode().on
  const [right, setRight] = useState(e.score === null || e.score === undefined ? '' : String(e.score))
  const [steps, setSteps] = useState(e.steps)
  const [note, setNote] = useState(e.note || '')
  const [text, setText] = useState('')
  const isItem = !!e.itemId
  const keep = (list, n = note) => { setSteps(list); saveSteps(e.itemId, list, n) }
  const add = () => { const lines = text.split('\n').map((x) => x.trim()).filter(Boolean); if (lines.length) keep([...steps, ...lines.map((x) => ({ t: x, done: false }))]); setText('') }
  const go = (st) => { act(e, st); onClose() }
  function tomorrow() {
    const d = nextSchoolDay(s, date < today() ? today() : date)
    update((x) => { const it = x.items.find((y) => y.id === e.itemId); if (it) it.date = d }, { undoable: true })
    toast(`Moved to ${fmt(d, { weekday: 'long' })}`, { label: 'Undo', fn: undo }); onClose()
  }
  return (
    <Modal title={e.subject} onClose={onClose}>
      <p className="sheet-sub">{[kid.nick, e.title, e.curriculum].filter(Boolean).join(', ')}</p>
      <div className="sheet-acts">
        {e.lessonId && !e.done && <button className="btn primary" onClick={() => { onClose(); onStart() }}><Icon name="play" size={18} /> Open the lesson</button>}
        {e.status === 'todo' && <button className="btn primary" onClick={() => go('doing')}><Icon name="play" size={18} /> Start the timer</button>}
        {e.status !== 'done' && <button className="btn" onClick={() => go('done')}>Mark done</button>}
        {e.status !== 'todo' && <button className="btn" onClick={() => go('todo')}>Back to To do</button>}
        {isItem && !e.done && !child && <button className="btn" onClick={tomorrow}>Not today</button>}
        {e.type === 'chore' && !child && <a className="btn" href="#rewards">Edit chores</a>}
        {e.type === 'read' && <a className="btn" href="#books">Open the bookshelf</a>}
      </div>
      {isItem && !child && <Field label="Score" hint="A percent, or right out of total like 18/20. Leave blank if you do not grade it"><input inputMode="text" autoComplete="off" value={right} onChange={(ev) => setRight(ev.target.value)} onBlur={() => { const m = right.trim().match(/^(\d+(?:\.\d+)?)\s*(?:%|\/\s*(\d+(?:\.\d+)?))?$/); if (!right.trim()) return saveScore(e.itemId, null); const n = m ? Math.round(m[2] ? (Number(m[1]) / Number(m[2])) * 100 : Number(m[1])) : NaN; if (!Number.isFinite(n) || n > 150) { toast('Type a percent, or something like 18/20'); return } saveScore(e.itemId, n); setRight(String(n)) }} placeholder="18/20" /></Field>}
      {isItem && <>
        <span className="field-label">Checklist</span>
        {steps.map((x, i) => (
          <div key={i} className={`step ${x.done ? 'done' : ''}`}><Check checked={x.done} onChange={() => keep(steps.map((y, j) => (j === i ? { ...y, done: !y.done } : y)))} label={x.t} /><span>{x.t}</span>{!child && <button className="icon-btn" aria-label={`Remove ${x.t}`} onClick={() => keep(steps.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>}</div>
        ))}
        {!child && <div className="row add-step"><input value={text} onChange={(ev) => setText(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && add()} placeholder="Practice set A" aria-label="Add a step" /><button className="btn" disabled={!text.trim()} onClick={add}>Add</button></div>}
        {child ? note && <p className="note-box">{note}</p> : <Field label="Note"><input value={note} onChange={(ev) => setNote(ev.target.value)} onBlur={() => keep(steps, note)} placeholder="Page numbers, supplies, anything to remember" /></Field>}
      </>}
    </Modal>
  )
}

const BITS = Array.from({ length: 28 }, (_, i) => ({ x: (i * 37) % 100, d: (i % 7) * 0.07, r: (i * 53) % 360, c: ['#f6c66a', '#e4572e', '#3fa27a', '#2d8fd5', '#a893ec'][i % 5] }))
const Party = ({ nick }) => <div className="party" aria-hidden="true">{BITS.map((b, i) => <i key={i} style={{ left: `${b.x}%`, background: b.c, animationDelay: `${b.d}s`, '--r': `${b.r}deg` }} />)}<b>{nick} made it to the top</b></div>

export default function Board({ date, setDate }) {
  const s = useStore()
  const kidm = useKidMode()
  const [who, setWho] = useState(kidm.kidId || 'all')
  useEffect(() => { setWho(kidm.kidId || 'all') }, [kidm.kidId])
  const [okList, setOkList] = useState(false)
  const [part, setPart] = useState(null)
  const [dragId, setDragId] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [party, setParty] = useState(null)
  const [life, setLife] = useState(false)
  const [snap, setSnap] = useState(null)
  const [lessonItem, setLessonItem] = useState(null)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }), useSensor(KeyboardSensor))
  useEffect(() => { if (!party) return; const t = setTimeout(() => setParty(null), 2600); return () => clearTimeout(t) }, [party])
  if (!s.kids.length) return (<div className="page"><div className="empty"><h2>Add a child to get started</h2><a className="btn primary" href="#more">Open More</a></div></div>)

  const isToday = date === today()
  const start = weekStart(date)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const plans = s.kids.map((kid) => ({ kid, list: boardFor(s, kid.id, date) }))
  const cards = plans.filter((p) => who === 'all' || p.kid.id === who).flatMap((p) => p.list.map((e) => ({ kid: p.kid, e }))).filter(({ e }) => !part || !e.part || e.part === part)
  const find = (id) => { const [k, ...r] = String(id).split('~'); const p = plans.find((x) => x.kid.id === k); const e = p?.list.find((x) => x.id === r.join('~')); return e ? { kid: p.kid, e } : null }
  const dragged = dragId && find(dragId)
  const opened = openId && find(openId)
  const hol = isHoliday(s, date)
  const waits = Object.entries(s.pending).filter(([, p]) => s.kids.some((k) => k.id === p.kidId)).map(([key, p]) => ({ key, ...p }))

  // Move a card. Checking it off, dragging it and the buttons all come through here.
  function act(e, to) {
    if (to === 'pause') return setTimer(date, e.tid, 'pause')
    if (date > today() && e.type !== 'lesson') return toast('This can be checked off on the day')
    if (to === 'doing' && !isToday) return toast('Timers run on today')
    if (e.kind === 'loop' && !e.next && to !== 'todo') return toast('Loop subjects go in order. Finish the one before it first')
    const flip = () => { const on = !e.done; flipCard(e, date); if (on && kidm.on && s.family.approve) setPending(date, e, true); else if (!on && e.pending) setPending(date, e, false) }
    if (kidm.on && e.done && !e.pending && s.family.approve) return toast('A grown up already said OK to this one')
    if (to === 'done') {
      if (e.done) return
      setTimer(date, e.tid, 'stop'); flip()
      const rest = plans.find((p) => p.kid.id === e.kidId).list.filter((x) => !x.done && x.id !== e.id)
      if (!rest.length) setParty({ nick: s.kids.find((k) => k.id === e.kidId).nick, at: Date.now() })
      return
    }
    if (e.done) flip()
    setTimer(date, e.tid, to === 'doing' ? 'start' : 'clear')
    if (to === 'doing' && e.lessonId) setLessonItem(e.itemId) // a lesson made in the app opens as it starts
  }
  function doLife(ids) {
    setLife(false)
    const n = lifeHappened(ids, date)
    if (!n) return toast('Nothing left to move. Today is clear')
    toast(`${n} ${n === 1 ? 'lesson' : 'lessons'} moved forward`, { label: 'Undo', fn: undo })
  }

  return (
    <div className="page board">
      <Climb s={s} date={date} kicker={fmt(date, { weekday: 'long' })} title={fmt(date, { month: 'long', day: 'numeric' })} />
      {!kidm.on && waits.length > 0 && <button className="ok-bar" onClick={() => setOkList(true)}><b>{waits.length}</b> {waits.length === 1 ? 'thing is' : 'things are'} finished and waiting for your OK<Icon name="right" size={18} /></button>}
      {(s.meals[date]?.dinner || s.notes.length > 0 || !kidm.on) && <a className="fam-strip" href="#family"><Icon name="home" size={18} /><span><b>{s.meals[date]?.dinner ? `Dinner: ${s.meals[date].dinner}` : 'Family board'}</b>{s.notes[0] ? <small>{s.notes[0].text}</small> : <small>Notes, dinners and the shopping list</small>}</span><Icon name="right" size={18} /></a>}
      <nav className="strip" aria-label="Pick a day">
        <button aria-label="Last week" onClick={() => setDate(addDays(date, -7))}><Icon name="left" size={18} /></button>
        {days.map((d) => <button key={d} className={`${d === date ? 'on' : ''} ${d === today() ? 'now' : ''} ${isSchoolDay(s, d) ? '' : 'off'}`} aria-pressed={d === date} aria-label={fmt(d)} onClick={() => setDate(d)}><span>{DAY_NAMES[dow(d)]}</span><b>{Number(d.slice(8))}</b></button>)}
        <button aria-label="Next week" onClick={() => setDate(addDays(date, 7))}><Icon name="right" size={18} /></button>
      </nav>
      <div className="bfilters">
        {!isToday && <button className="go-today" onClick={() => setDate(today())}>Back to today</button>}
        {plans.filter(({ kid }) => !kidm.kidId || kid.id === kidm.kidId).map(({ kid, list }) => {
          const n = list.filter((x) => x.done).length, t = tintOf(s, kid), on = who === kid.id
          return (
            <button key={kid.id} className={`kidring ${on ? 'on' : ''}`} aria-pressed={on} style={{ '--tint': t.bg, '--deep': t.deep }} onClick={() => setWho(on ? 'all' : kid.id)}>
              <span className="ringed" style={{ '--p': list.length ? n / list.length : 0 }}><Avatar id={kid.avatar} size={36} /></span>
              <span><b>{kid.nick}</b><small>{n} of {list.length}</small></span><Coins n={coinBalance(s, kid.id)} />
            </button>
          )
        })}
        {PARTS.map(([id, label, icon]) => <button key={id} className={`part ${id} ${part === id ? 'on' : ''}`} aria-pressed={part === id} onClick={() => setPart(part === id ? null : id)}><Icon name={icon} size={19} />{label}</button>)}
      </div>
      {hol && <p className="day-banner">{hol.label || 'Day off'}. Lessons pick back up {fmt(nextSchoolDay(s, date), { weekday: 'long', month: 'long', day: 'numeric' })}</p>}

      <DndContext sensors={sensors} onDragStart={(ev) => setDragId(ev.active.id)} onDragCancel={() => setDragId(null)} onDragEnd={(ev) => { const c = find(ev.active.id); setDragId(null); if (c && ev.over && ev.over.id !== c.e.status) act(c.e, ev.over.id) }}>
        <div className="bcols">
          {COLS.map(([id, label]) => {
            const list = cards.filter(({ e }) => e.status === id)
            return (
              <Column key={id} id={id} label={label} n={list.length}>
                {list.map(({ kid, e }) => <Card key={`${kid.id}~${e.id}`} s={s} e={e} kid={kid} act={act} onOpen={() => setOpenId(`${kid.id}~${e.id}`)} />)}
                {!list.length && <p className="bempty">{id === 'todo' ? (cards.length ? 'All started or done' : 'Nothing planned') : id === 'doing' ? 'Tap play or drag a card here' : 'Finished cards land here'}</p>}
              </Column>
            )
          })}
        </div>
        <DragOverlay dropAnimation={{ duration: 200 }}>{dragged ? <Card overlay s={s} e={dragged.e} kid={dragged.kid} act={() => {}} /> : null}</DragOverlay>
      </DndContext>

      <div className="cal-actions">
        {isToday && !kidm.on && <button className="btn" onClick={() => (s.kids.length > 1 ? setLife(true) : doLife([s.kids[0].id]))}><Icon name="umbrella" size={20} /> Life happened</button>}
        {!kidm.on && <button className="btn" onClick={() => setSnap(who === 'all' ? s.kids[0].id : who)}><Icon name="camera" size={20} /> Snap work</button>}
        {!kidm.on && <a className="btn" href="#rewards"><Icon name="plus" size={20} /> Add a chore</a>}
        {!kidm.on && <a className="btn" href="#books"><Icon name="book" size={20} /> Add a book</a>}
      </div>
      <NorthridgeAd s={s} kind="paige" spot="today" />
      {party && <Party key={party.at} nick={party.nick} />}
      {opened && <CardSheet key={openId} s={s} e={opened.e} kid={opened.kid} date={date} act={act} onClose={() => setOpenId(null)} onStart={() => setLessonItem(opened.e.itemId)} />}
      {okList && waits.length > 0 && <Modal title="Waiting for your OK" onClose={() => setOkList(false)}>{waits.map((w) => { const k = s.kids.find((x) => x.id === w.kidId); return <div key={w.key} className="ok-row"><Avatar id={k.avatar} size={34} /><span><b>{w.title}</b><small>{k.nick}, {fmt(w.key.slice(0, 10), { weekday: 'long' })}, {w.coins} {w.coins === 1 ? 'coin' : 'coins'}</small></span><button className="btn small" onClick={() => { sendBack(w.key); toast(`Sent back to ${k.nick}`) }}>Not yet</button><button className="btn small primary" onClick={() => approve([w.key])}>OK</button></div> })}<div className="modal-actions"><button className="btn primary" onClick={() => { approve(waits.map((w) => w.key)); setOkList(false); toast('All approved') }}>OK to all</button></div></Modal>}
      {life && <WhoSheet kind="life" kids={s.kids} onClose={() => setLife(false)} onPick={doLife} />}
      {snap && <SampleModal kidId={snap} onClose={() => setSnap(null)} />}
      {lessonItem && <StartLesson itemId={lessonItem} onClose={() => setLessonItem(null)} />}
    </div>
  )
}
