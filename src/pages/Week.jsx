import { useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { Avatar } from '../avatars.jsx'
import { addDays, choresFor, dow, ensureLoop, fmt, isHoliday, itemLabel, lessonTitle, tintOf, today, toggleItem, update, useStore, weekStart } from '../store.js'
import { Check, Icon, KidTabs, Modal, toast } from '../ui.jsx'
import { StartLesson } from './Lessons.jsx'

function Chip({ item, label, onOpen, overlay = false }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.id, disabled: overlay })
  return (
    <div ref={overlay ? undefined : setNodeRef} {...(overlay ? {} : listeners)} {...(overlay ? {} : attributes)} className={`chip ${item.done ? 'done' : ''} ${isDragging ? 'ghosted' : ''} ${overlay ? 'overlay' : ''}`} style={{ '--c': label.color }} onClick={onOpen}>
      <span className="chip-text"><strong>{label.subject}</strong>{label.title && <span>{label.title}</span>}</span>
      <span onClick={(e) => e.stopPropagation()}><Check checked={item.done} onChange={() => !overlay && toggleItem(item.id)} label={`${label.subject} ${label.title}`} /></span>
    </div>
  )
}

function DayCol({ date, isToday, holiday, off, children, count }) {
  const { setNodeRef, isOver } = useDroppable({ id: date })
  return (
    <section ref={setNodeRef} className={`day-col ${isOver ? 'over' : ''} ${isToday ? 'is-today' : ''} ${holiday || off ? 'is-off' : ''}`} aria-label={fmt(date)}>
      <header><strong>{fmt(date, { weekday: 'short' })}</strong><span>{fmt(date, { month: 'short', day: 'numeric' })}</span>{isToday && <em>Today</em>}</header>
      {holiday && <p className="day-note">{holiday.label || 'Day off'}</p>}
      <div className="day-items">{children}</div>
      {count === 0 && !holiday && <p className="day-empty">{off ? 'Open day' : 'Drop lessons here'}</p>}
    </section>
  )
}

function LoopQueue({ kid }) {
  const s = useStore()
  const L = s.loop[kid.id]
  const subs = (L?.order || []).map((id) => s.subjects.find((x) => x.id === id)).filter(Boolean)
  const move = (i, dir) => update((d) => { const o = d.loop[kid.id].order; const j = i + dir; if (j < 0 || j >= o.length) return; const nextId = o[d.loop[kid.id].next]; [o[i], o[j]] = [o[j], o[i]]; d.loop[kid.id].next = Math.max(0, o.indexOf(nextId)) })
  return (
    <section className="loop-card">
      <header>
        <h3><Avatar id={kid.avatar} size={26} /> {kid.nick}'s loop</h3>
        {subs.length > 0 && (
          <label className="per-day">Per day
            <button className="icon-btn" aria-label="Fewer per day" onClick={() => update((d) => { ensureLoop(d, kid.id).perDay = Math.max(0, L.perDay - 1) })}>−</button>
            <b>{L.perDay}</b>
            <button className="icon-btn" aria-label="More per day" onClick={() => update((d) => { ensureLoop(d, kid.id).perDay = Math.min(6, L.perDay + 1) })}>+</button>
          </label>
        )}
      </header>
      {subs.length === 0 ? <p className="hint">No loop subjects yet. Open a subject under More and switch it to Loop. Loop subjects take turns and only move on when one gets done, so a missed day never throws them off</p> : (
        <ol className="loop-list">
          {subs.map((sub, i) => (
            <li key={sub.id} className={i === L.next ? 'next' : ''} style={{ '--c': sub.color }}>
              <span className="loop-name"><strong>{sub.name}</strong><span>{lessonTitle(sub, L.pos[sub.id] || 0) || sub.curriculum}</span></span>
              {i === L.next ? <em>Next up</em> : <button className="btn small ghost" onClick={() => update((d) => { d.loop[kid.id].next = i })}>Make next</button>}
              <button className="icon-btn" aria-label={`Move ${sub.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
              <button className="icon-btn" aria-label={`Move ${sub.name} down`} disabled={i === subs.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default function Week() {
  const s = useStore()
  const [start, setStart] = useState(weekStart(today()))
  const [kidId, setKidId] = useState(s.kids.length === 1 ? s.kids[0].id : 'all')
  const [dragId, setDragId] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [lessonItem, setLessonItem] = useState(null)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor))
  const all = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i))
  const inView = (it) => (kidId === 'all' || it.kidId === kidId) && it.date >= all[0] && it.date <= all[6]
  const weekItems = s.items.filter(inView)
  const days = all.filter((d) => s.family.schoolDays.includes(dow(d)) || [1, 2, 3, 4, 5].includes(dow(d)) || weekItems.some((it) => it.date === d))
  const order = (a, b) => s.kids.findIndex((k) => k.id === a.kidId) - s.kids.findIndex((k) => k.id === b.kidId) || s.subjects.findIndex((x) => x.id === a.subjectId) - s.subjects.findIndex((x) => x.id === b.subjectId)
  const dragItem = s.items.find((it) => it.id === dragId)
  const openItem = s.items.find((it) => it.id === openId)
  const moveTo = (id, date) => update((d) => { const it = d.items.find((x) => x.id === id); if (it) it.date = date })

  return (
    <div className="page week">
      <header className="page-head">
        <h1>Week of {fmt(start, { month: 'long', day: 'numeric' })}</h1>
        <div className="week-nav">
          <button className="icon-btn" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><Icon name="left" /></button>
          <button className="btn small" onClick={() => setStart(weekStart(today()))} disabled={start === weekStart(today())}>This week</button>
          <button className="icon-btn" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><Icon name="right" /></button>
        </div>
      </header>
      <KidTabs kids={s.kids} value={kidId} onChange={setKidId} all={s.kids.length > 1} />
      <p className="hint drag-hint">Drag a lesson to another day, or tap it for more choices. On a phone, press and hold to pick it up</p>

      <DndContext sensors={sensors} onDragStart={(e) => setDragId(e.active.id)} onDragCancel={() => setDragId(null)} onDragEnd={(e) => { setDragId(null); if (e.over && dragItem && e.over.id !== dragItem.date) moveTo(e.active.id, e.over.id) }}>
        <div className="week-grid" style={{ '--cols': days.length }}>
          {days.map((d) => {
            const list = weekItems.filter((it) => it.date === d).sort(order)
            return (
              <DayCol key={d} date={d} isToday={d === today()} holiday={isHoliday(s, d)} off={!s.family.schoolDays.includes(dow(d))} count={list.length}>
                {s.trips.filter((t) => t.date === d).map((t) => <p key={t.id} className="trip-tag"><b>Field trip</b> {t.place}</p>)}
                {s.kids.filter((k) => kidId === 'all' || k.id === kidId).map((k) => {
                  const mine = list.filter((it) => it.kidId === k.id)
                  const chores = choresFor(s, k.id, d)
                  if (!mine.length) return null
                  const t = tintOf(s, k)
                  const n = mine.filter((it) => it.done).length
                  return (
                    <div key={k.id} className="wk-kid" style={{ '--tint': t.bg, '--deep': t.deep }}>
                      <header><Avatar id={k.avatar} size={24} /><b>{k.nick}</b><span>{n}/{mine.length}</span></header>
                      <progress value={n} max={mine.length} aria-label={`${n} of ${mine.length} lessons done`} />
                      {mine.map((it) => <Chip key={it.id} item={it} label={itemLabel(s, it)} onOpen={() => setOpenId(it.id)} />)}
                      {chores.length > 0 && <small>{chores.length} {chores.length === 1 ? 'chore' : 'chores'}, {chores.filter((c) => c.done).length} done</small>}
                    </div>
                  )
                })}
              </DayCol>
            )
          })}
        </div>
        <DragOverlay dropAnimation={{ duration: 180 }}>{dragItem ? <Chip overlay item={dragItem} label={itemLabel(s, dragItem)} /> : null}</DragOverlay>
      </DndContext>

      <div className="loops">
        <h2>Loop queue</h2>
        {s.kids.filter((k) => kidId === 'all' || k.id === kidId).map((k) => <LoopQueue key={k.id} kid={k} />)}
      </div>

      {openItem && (() => { const l = itemLabel(s, openItem); return (
        <Modal title={`${l.subject}${l.title ? ', ' + l.title : ''}`} onClose={() => setOpenId(null)}>
          <p className="hint">Planned for {fmt(openItem.date)}</p>
          {openItem.lessonId && !openItem.done && <button className="btn primary block" onClick={() => { setLessonItem(openItem.id); setOpenId(null) }}><Icon name="play" size={18} /> Start the lesson</button>}
          <button className={`btn ${openItem.lessonId && !openItem.done ? '' : 'primary'} block`} onClick={() => { toggleItem(openItem.id); setOpenId(null) }}>{openItem.done ? 'Mark not done' : 'Mark done'}</button>
          <span className="field-label">Move to</span>
          <div className="move-days">
            {[...days, addDays(start, 7)].filter((d) => d !== openItem.date).map((d) => <button key={d} className="btn small" onClick={() => { moveTo(openItem.id, d); setOpenId(null); toast(`Moved to ${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}`) }}>{d === addDays(start, 7) ? 'Next Mon' : fmt(d, { weekday: 'short' })}</button>)}
          </div>
        </Modal>) })()}
      {lessonItem && <StartLesson itemId={lessonItem} onClose={() => setLessonItem(null)} />}
    </div>
  )
}
