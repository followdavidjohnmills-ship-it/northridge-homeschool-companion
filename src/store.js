// All family data lives on the parent's own device (localStorage for records,
// IndexedDB for photos). The only server call is Make a Lesson, which sends a lesson request (grade,
// subject, topic, and any page the parent chose to upload) and gets a lesson back. Lessons, results
// and everything about the children stay here.
import { useSyncExternalStore } from 'react'
import { RHYTHMS, SUBJECT_COLORS } from './data.js'

const KEY = 'nhc.v1'

// ---------- dates (local, YYYY-MM-DD) ----------
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const today = () => ymd(new Date())
export const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return ymd(d) }
export const dow = (s) => parseDate(s).getDay()
export const weekStart = (s) => addDays(s, -((dow(s) + 6) % 7)) // Monday
export const fmt = (s, opts = { weekday: 'long', month: 'long', day: 'numeric' }) => parseDate(s).toLocaleDateString('en-US', opts)
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

function defaultYear() {
  const now = new Date()
  const startYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
  return { yearStart: `${startYear}-08-10`, yearEnd: `${startYear + 1}-05-28` }
}

export function blankState() {
  return {
    v: 1,
    setupDone: false,
    family: { rhythm: 'structured', schoolDays: [1, 2, 3, 4, 5], coopDay: null, ...defaultYear(), holidays: [], state: 'FL', goalDays: 180, autoAttend: true, lifeMode: 'shift', showLinks: true },
    kids: [],
    subjects: [],
    items: [],
    loop: {},
    loopLog: [],
    attendance: {},
    books: [],
    trips: [],
    samples: [],
    lessons: [], // Make a Lesson: { id, kidId, mode, status: draft | approved, createdOn, lesson, source, cost, model, check }
    chores: [], // { id, kidId, title, coins, days: [0-6], once: date | null, from }
    choreLog: {}, // 'choreId|date' -> { kidId, title, coins }
    rewards: [], // { id, title, cost }
    spends: [], // { id, kidId, title, cost, date }
    shelf: [], // books being read, with a plan
    readLog: {}, // 'bookId|date' -> { kidId, n, from, coins }
    notes: [], // family board: { id, text, look, on }
    meals: {}, // date -> { dinner }
    grocery: [], // { id, t, done }
    pending: {}, // 'date|card' -> { kidId, title, coins }: finished by a child, waiting for a parent
    timers: {}, // 'date|card' -> { on, at, spent seconds }
    results: [], // a child's finished made lesson: { id, lessonId, kidId, date, right, total, answers }
  }
}

let state = load()
let undoSnap = null
const listeners = new Set()

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...blankState(), ...JSON.parse(raw) }
  } catch { /* storage unavailable, run in memory */ }
  return blankState()
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ } }

export function getState() { return state }
export function useStore() { return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state) }
export function update(fn, { undoable = false } = {}) {
  const draft = structuredClone(state)
  if (undoable) undoSnap = state
  fn(draft)
  state = draft
  save()
  listeners.forEach((l) => l())
}
export function undo() { if (!undoSnap) return; state = undoSnap; undoSnap = null; save(); listeners.forEach((l) => l()) }
// Changes that came from another device. They also go into the undo copy, so Undo never throws away
// something another person just did.
export function applyRemote(next, patch) { state = next; if (undoSnap) undoSnap = patch(undoSnap); save(); listeners.forEach((l) => l()) }
export function onChange(l) { listeners.add(l); return () => listeners.delete(l) }
export function replaceState(next) { state = { ...blankState(), ...next }; save(); listeners.forEach((l) => l()) }

// ---------- calendar ----------
export const isHoliday = (s, date) => s.family.holidays.find((h) => date >= h.start && date <= (h.end || h.start))
export const isSchoolDay = (s, date) => s.family.schoolDays.includes(dow(date)) && !isHoliday(s, date)
export function nextSchoolDay(s, after) { let d = addDays(after, 1); for (let i = 0; i < 400 && !isSchoolDay(s, d); i++) d = addDays(d, 1); return d }
const isSlot = (s, sub, date) => sub.days.includes(dow(date)) && !isHoliday(s, date)
function nextSlot(s, sub, after) { let d = addDays(after, 1); for (let i = 0; i < 400 && !isSlot(s, sub, d); i++) d = addDays(d, 1); return d }

// ---------- lessons ----------
export function lessonTitle(sub, idx) {
  const p = sub.plan || { type: 'open' }
  if (p.type === 'numbered') return `${p.label || 'Lesson'} ${(p.start || 1) + idx}`
  if (p.type === 'list') return p.list[idx] ?? ''
  return ''
}
const lessonLimit = (sub) => (sub.plan?.type === 'list' ? sub.plan.list.length : sub.plan?.type === 'numbered' && sub.plan.total ? Math.max(0, sub.plan.total - (sub.plan.start || 1) + 1) : Infinity)

// Lay a subject's remaining lessons onto its days, from a date to the end of the school year.
// The same lesson gets the same id on every device, so two devices laying out a week agree.
function itemId(s, subId, n) { const id = `${subId}.${n}`; return s.items.some((it) => it.id === id) ? uid() : id }
export function scheduleSubject(s, sub, from) {
  s.items = s.items.filter((it) => !(it.subjectId === sub.id && !it.done && it.date >= from))
  if (sub.mode === 'loop') { s.items = s.items.filter((it) => it.subjectId !== sub.id || it.done); return }
  let idx = s.items.filter((it) => it.subjectId === sub.id).length
  const limit = lessonLimit(sub)
  let d = from
  if (!isSlot(s, sub, d)) d = nextSlot(s, sub, addDays(d, -0))
  const end = s.family.yearEnd
  const taken = new Set(s.items.filter((it) => it.subjectId === sub.id && it.done).map((it) => it.date)) // a day whose lesson is done does not get a second one
  for (let guard = 0; guard < 400 && d <= end && idx < limit; guard++) {
    if (!taken.has(d)) { s.items.push({ id: itemId(s, sub.id, idx), kidId: sub.kidId, subjectId: sub.id, n: idx, date: d, done: false, doneOn: null }); idx++ }
    d = nextSlot(s, sub, d)
  }
}
export function rebuildAll(s, from = today()) { s.subjects.forEach((sub) => scheduleSubject(s, sub, from)) }

export function defaultDays(family, kind, n = 0) {
  const days = family.schoolDays.filter((d) => d !== family.coopDay)
  if (kind === 'core') return days
  if (kind === 'alt') return days.filter((_, i) => i % 2 === n % 2).length ? days.filter((_, i) => i % 2 === n % 2) : days
  return [days[n % days.length]]
}

export function addSubject(s, { kidId, name, curriculum = '', kind = 'core', mode, plan, days }) {
  const rhythm = RHYTHMS.find((r) => r.id === s.family.rhythm)
  const count = s.subjects.filter((x) => x.kidId === kidId).length
  const sub = {
    id: uid(), kidId, name, curriculum,
    mode: mode || (kind === 'extra' && rhythm?.loop ? 'loop' : 'fixed'),
    days: days || defaultDays(s.family, kind, count),
    plan: plan || (curriculum ? { type: 'numbered', start: 1, label: 'Lesson' } : { type: 'open' }),
    color: SUBJECT_COLORS[count % SUBJECT_COLORS.length],
  }
  s.subjects.push(sub)
  ensureLoop(s, kidId)
  if (sub.mode === 'loop') s.loop[kidId].order.push(sub.id)
  else scheduleSubject(s, sub, today())
  return sub
}
export function removeSubject(s, id) {
  const sub = s.subjects.find((x) => x.id === id)
  if (!sub) return
  s.subjects = s.subjects.filter((x) => x.id !== id)
  s.items = s.items.filter((it) => it.subjectId !== id || it.done) // keep the record of finished work
  if (s.loop[sub.kidId]) s.loop[sub.kidId].order = s.loop[sub.kidId].order.filter((x) => x !== id)
}
export function ensureLoop(s, kidId) {
  if (!s.loop[kidId]) s.loop[kidId] = { perDay: s.family.rhythm === 'cm' ? 2 : 1, order: [], next: 0, pos: {} }
  return s.loop[kidId]
}
export function setSubjectMode(s, sub, mode) {
  const L = ensureLoop(s, sub.kidId)
  sub.mode = mode
  L.order = L.order.filter((x) => x !== sub.id)
  if (mode === 'loop') { L.order.push(sub.id); L.pos[sub.id] = s.items.filter((it) => it.subjectId === sub.id && it.done).length + s.loopLog.filter((l) => l.subjectId === sub.id).length }
  scheduleSubject(s, sub, today())
}

// ---------- today ----------
export const attKey = (kidId, date) => `${kidId}|${date}`
export function markPresent(s, kidId, date, present = true) {
  if (present) s.attendance[attKey(kidId, date)] = { present: true, hours: s.attendance[attKey(kidId, date)]?.hours ?? null }
  else delete s.attendance[attKey(kidId, date)]
}
export function toggleItem(id) {
  update((s) => {
    const it = s.items.find((x) => x.id === id)
    if (!it) return
    it.done = !it.done
    it.doneOn = it.done ? today() : null
    it.coins = it.done ? lessonCoins(s) : 0
    if (it.done && s.family.autoAttend) markPresent(s, it.kidId, today())
  })
}
export function itemsFor(s, kidId, date) {
  return s.items.filter((it) => it.kidId === kidId && it.date === date).sort((a, b) => subIndex(s, a) - subIndex(s, b))
}
const subIndex = (s, it) => (it.lessonId ? 999 : s.subjects.findIndex((x) => x.id === it.subjectId))
export function overdueFor(s, kidId, date) {
  return s.items.filter((it) => it.kidId === kidId && !it.done && it.date < date).sort((a, b) => (a.date < b.date ? -1 : 1))
}
export const MADE_COLOR = '#0f7c8c'
export function itemLabel(s, it) {
  if (it.lessonId) {
    const L = s.lessons.find((x) => x.id === it.lessonId)
    const r = s.results.find((x) => x.itemId === it.id)
    return { subject: L?.lesson.subject || 'Lesson', title: (L?.lesson.title || 'Removed lesson') + (r ? ` (check ${r.right} of ${r.total})` : ''), color: MADE_COLOR, curriculum: 'Made in the app', lessonId: it.lessonId }
  }
  const sub = s.subjects.find((x) => x.id === it.subjectId)
  if (!sub) return { subject: 'Removed subject', title: '', color: '#888', curriculum: '' }
  return { subject: sub.name, title: lessonTitle(sub, it.n), color: sub.color, curriculum: sub.curriculum }
}

// Life Happened: every unfinished lesson dated today or earlier slides forward.
// shift = the whole subject moves back one slot so lessons stay in order and no day doubles up.
// stack = only the unfinished lessons move, onto the next school day.
export function lifeHappened(kidIds, date = today()) {
  let moved = 0
  update((s) => {
    for (const kidId of kidIds) {
      // Made lessons are one-offs, so they just move to the next school day.
      const made = s.items.filter((it) => it.kidId === kidId && it.lessonId && !it.done && it.date <= date)
      if (made.length) { const target = nextSchoolDay(s, date); made.forEach((it) => { it.date = target }); moved += made.length }
      const subs = s.subjects.filter((x) => x.kidId === kidId && x.mode !== 'loop')
      for (const sub of subs) {
        const open = s.items.filter((it) => it.subjectId === sub.id && !it.done).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.n - b.n))
        const late = open.filter((it) => it.date <= date)
        if (!late.length) continue
        moved += late.length
        if (s.family.lifeMode === 'stack') {
          const target = nextSchoolDay(s, date)
          late.forEach((it) => { it.date = target })
        } else {
          const slots = open.filter((it) => it.date > date).map((it) => it.date)
          let last = slots.length ? slots[slots.length - 1] : date
          while (slots.length < open.length) { last = nextSlot(s, sub, last); slots.push(last) }
          open.forEach((it, i) => { it.date = slots[i] })
        }
      }
    }
  }, { undoable: true })
  return moved
}

// ---------- loop ----------
export function loopToday(s, kidId, date = today(), extra = 0) {
  const L = s.loop[kidId]
  const done = s.loopLog.filter((l) => l.kidId === kidId && l.date === date)
  if (!L || !L.order.length) return { done, upcoming: [] }
  const want = Math.max(extra, L.perDay - done.length + extra)
  const upcoming = []
  const used = {}
  for (let i = 0; i < Math.min(want, 12); i++) {
    const subjectId = L.order[(L.next + i) % L.order.length]
    const sub = s.subjects.find((x) => x.id === subjectId)
    if (!sub) continue
    const idx = (L.pos[subjectId] || 0) + (used[subjectId] || 0)
    used[subjectId] = (used[subjectId] || 0) + 1
    if (idx >= lessonLimit(sub)) continue
    upcoming.push({ subjectId, name: sub.name, title: lessonTitle(sub, idx), color: sub.color, key: `${subjectId}-${i}` })
  }
  return { done, upcoming }
}
export function completeLoop(kidId, subjectId) {
  update((s) => {
    const L = ensureLoop(s, kidId)
    const sub = s.subjects.find((x) => x.id === subjectId)
    if (!sub) return
    const idx = L.pos[subjectId] || 0
    s.loopLog.push({ id: uid(), kidId, subjectId, name: sub.name, title: lessonTitle(sub, idx), date: today(), coins: lessonCoins(s) })
    L.pos[subjectId] = idx + 1
    L.next = (L.order.indexOf(subjectId) + 1) % L.order.length
    if (s.family.autoAttend) markPresent(s, kidId, today())
  })
}
export function undoLoop(logId) {
  update((s) => {
    const entry = s.loopLog.find((l) => l.id === logId)
    if (!entry) return
    s.loopLog = s.loopLog.filter((l) => l.id !== logId)
    const L = ensureLoop(s, entry.kidId)
    L.pos[entry.subjectId] = Math.max(0, (L.pos[entry.subjectId] || 1) - 1)
    const i = L.order.indexOf(entry.subjectId)
    if (i >= 0) L.next = i
  })
}

// ---------- records ----------
export function attendanceDays(s, kidId, from, to) {
  return Object.keys(s.attendance).filter((k) => k.startsWith(kidId + '|')).map((k) => k.split('|')[1]).filter((d) => (!from || d >= from) && (!to || d <= to)).sort()
}
export function attendanceHours(s, kidId, from, to) {
  return attendanceDays(s, kidId, from, to).reduce((sum, d) => sum + (Number(s.attendance[attKey(kidId, d)]?.hours) || 0), 0)
}
export function completedLog(s, kidId, from, to) {
  const fixed = s.items.filter((it) => it.kidId === kidId && it.done).map((it) => { const l = itemLabel(s, it); return { date: it.doneOn || it.date, subject: l.subject, title: l.title, curriculum: l.curriculum } })
  const loops = s.loopLog.filter((l) => l.kidId === kidId).map((l) => ({ date: l.date, subject: l.name, title: l.title, curriculum: s.subjects.find((x) => x.id === l.subjectId)?.curriculum || '' }))
  return [...fixed, ...loops].filter((e) => (!from || e.date >= from) && (!to || e.date <= to)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export function toCSV(rows) {
  return rows.map((r) => r.map((c) => { const v = String(c ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v }).join(',')).join('\n')
}
export function download(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// ---------- Make a Lesson ----------
// A random code for this family's lesson allowance. Not tied to any person; it only lets the lesson
// server count how many lessons this device has made this month.
export function familyCode() {
  if (state.family.aiCode) return state.family.aiCode
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  update((d) => { d.family.aiCode = code })
  return code
}
export function saveDraft({ kidId, mode, lesson, source, grade = '', minutes = null, cost = null, model = '', sample = false, check = null }) {
  const id = uid()
  update((d) => { d.lessons.unshift({ id, kidId, mode, status: 'draft', createdOn: today(), grade, minutes, lesson, source, cost, model, sample, check }) })
  return id
}
export function approveLesson(id) { update((d) => { const L = d.lessons.find((x) => x.id === id); if (L) L.status = 'approved' }) }
export function deleteLesson(id) {
  update((d) => {
    d.lessons = d.lessons.filter((x) => x.id !== id)
    d.items = d.items.filter((it) => it.lessonId !== id || it.done) // keep finished work in the record
  }, { undoable: true })
}
// One tap: the lesson goes on the child's list for that day, which is also the week plan.
export function planLesson(lessonId, kidId, date = today()) {
  let itemId = null
  update((d) => {
    const have = d.items.find((it) => it.lessonId === lessonId && it.kidId === kidId && !it.done)
    if (have) { have.date = date; itemId = have.id; return }
    itemId = uid()
    d.items.push({ id: itemId, kidId, lessonId, subjectId: null, n: 0, date, done: false, doneOn: null })
  })
  return itemId
}
// The child's own rating of the "I can" goal at the end: yes, almost or notyet.
export const FEELINGS = { yes: 'I can do it', almost: 'Almost', notyet: 'Not yet' }
export function rateLesson(itemId, feel) { update((d) => { const r = d.results.find((x) => x.itemId === itemId); if (r) r.feel = feel }) }
export function finishLesson({ itemId, lessonId, kidId, right, total, answers }) {
  update((d) => {
    let it = d.items.find((x) => x.id === itemId)
    if (!it) { it = { id: uid(), kidId, lessonId, subjectId: null, n: 0, date: today(), done: false, doneOn: null }; d.items.push(it) }
    if (!it.done) it.coins = lessonCoins(d)
    it.done = true
    it.doneOn = today()
    d.results = d.results.filter((r) => r.itemId !== it.id)
    d.results.push({ id: uid(), itemId: it.id, lessonId, kidId, date: today(), right, total, answers, feel: null })
    itemId = it.id
    if (d.family.autoAttend) markPresent(d, kidId, today())
  })
  return itemId
}

// ---------- day schedule (Today) ----------
// Each lesson gets a start time and a length. Lessons fall in order from the time the school day
// starts, with a short gap between. A parent can pin a time for one day or for every day.
export const DAY_START = '08:30'
export const GAP_MIN = 10
export const DEFAULT_MIN = 30
export const toMin = (t) => { const [h, m] = String(t || DAY_START).split(':').map(Number); return (h || 0) * 60 + (m || 0) }
export const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const clock = (m, ampm = false) => { const h = Math.floor(m / 60); const t = `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`; return ampm ? `${t} ${h < 12 ? 'am' : 'pm'}` : t }

export function dayPlan(s, kidId, date, extra = 0) {
  const isToday = date === today()
  const subOf = (id) => s.subjects.find((x) => x.id === id)
  const lp = isToday ? loopToday(s, kidId, date, extra) : { done: [], upcoming: [] }
  const upcoming = isSchoolDay(s, date) ? lp.upcoming : lp.upcoming.slice(0, extra)
  const raw = [
    ...itemsFor(s, kidId, date).map((it) => {
      const l = itemLabel(s, it); const sub = subOf(it.subjectId); const L = it.lessonId && s.lessons.find((x) => x.id === it.lessonId)
      return { key: it.id, kind: 'item', itemId: it.id, subjectId: it.subjectId || null, subject: l.subject, title: l.title, color: l.color, done: !!it.done, lessonId: it.lessonId || null, pin: it.time || sub?.time || null, mins: it.mins || sub?.minutes || L?.minutes || DEFAULT_MIN }
    }),
    ...lp.done.map((l) => { const sub = subOf(l.subjectId); return { key: l.id, kind: 'loopdone', logId: l.id, subjectId: l.subjectId, subject: l.name, title: l.title, color: sub?.color || '#888', done: true, loop: true, pin: sub?.time || null, mins: sub?.minutes || DEFAULT_MIN } }),
    ...upcoming.map((l, i) => { const sub = subOf(l.subjectId); return { key: l.key, kind: 'loop', subjectId: l.subjectId, subject: l.name, title: l.title, color: l.color, done: false, loop: true, next: i === 0, pin: sub?.time || null, mins: sub?.minutes || DEFAULT_MIN } }),
  ]
  const gap = s.family.gapMin ?? GAP_MIN
  const busy = []
  raw.filter((e) => e.pin).forEach((e) => { e.start = toMin(e.pin); busy.push([e.start, e.start + e.mins]) })
  let cur = toMin(s.family.dayStart)
  raw.filter((e) => !e.pin).forEach((e) => {
    for (let moved = true, n = 0; moved && n < 50; n++) { moved = false; for (const [a, b] of busy) if (cur < b && cur + e.mins > a) { cur = b + gap; moved = true } }
    e.start = cur; busy.push([cur, cur + e.mins]); cur += e.mins + gap
  })
  return raw.sort((a, b) => a.start - b.start)
}

// Pin a lesson's time. everyDay sets the subject's own time and length, so every day follows it.
// An empty time puts it back in order.
export function setLessonTime({ itemId, subjectId, time, mins, everyDay }) {
  update((s) => {
    const it = itemId && s.items.find((x) => x.id === itemId)
    const sub = subjectId && s.subjects.find((x) => x.id === subjectId)
    if (everyDay && sub) {
      sub.time = time || null; sub.minutes = mins || null
      if (it) { delete it.time; delete it.mins }
    } else if (it) {
      it.time = time || null; it.mins = mins || null
    } else if (sub) {
      sub.time = time || null; sub.minutes = mins || null
    }
  })
}

// ---------- finish dates ----------
export const doneCount = (s, sub) => s.items.filter((it) => it.subjectId === sub.id && it.done).length + s.loopLog.filter((l) => l.subjectId === sub.id).length
// How far along a subject is, and the day its last lesson lands on. Null when there is no last lesson.
// The date can run past the end of the school year, which is the point: it shows when a pace is too slow.
export function subjectProgress(s, sub) {
  const total = lessonLimit(sub)
  if (!Number.isFinite(total) || !total) return null
  const done = Math.min(doneCount(s, sub), total)
  if (done >= total) return { total, done, finish: null }
  if (sub.mode === 'loop' || !sub.days.length) return { total, done, finish: null }
  const open = s.items.filter((it) => it.subjectId === sub.id && !it.done).map((it) => it.date).sort()
  let left = total - done - open.length
  let d = open.length && open[open.length - 1] >= today() ? open[open.length - 1] : addDays(today(), -1)
  while (left-- > 0) d = nextSlot(s, sub, d)
  return { total, done, finish: d }
}

// ---------- chores, coins and rewards ----------
// Coins are saved on each finished lesson and chore, so changing a value later never changes a balance.
export const LESSON_COINS = 2
export const lessonCoins = (s) => s.family.lessonCoins ?? LESSON_COINS
export const choreKey = (id, date) => `${id}|${date}`
const onceDone = (s, id) => Object.keys(s.choreLog).find((k) => k.startsWith(id + '|'))
// A chore can take turns: a different child each week, in order.
const weekNo = (date) => Math.round(parseDate(weekStart(date)).getTime() / 6048e5)
export function choreKid(s, c, date, ahead = 0) {
  const turns = (c.turns || []).filter((id) => s.kids.some((k) => k.id === id))
  if (c.once || turns.length < 2) return c.kidId
  const n = weekNo(date) - weekNo(c.from || date) + ahead
  return turns[((n % turns.length) + turns.length) % turns.length]
}
// A one time chore that did not get done waits on today until it does.
export function choresFor(s, kidId, date) {
  return s.chores.filter((c) => {
    const log = s.choreLog[choreKey(c.id, date)]
    if (log) return log.kidId === kidId
    if (choreKid(s, c, date) !== kidId) return false
    if (c.once) return !onceDone(s, c.id) && (c.once === date || (c.once < date && date === today()))
    return c.days.includes(dow(date)) && date >= (c.from || '')
  }).map((c) => ({ ...c, done: !!s.choreLog[choreKey(c.id, date)] }))
}
export function toggleChore(id, date) {
  update((s) => {
    const c = s.chores.find((x) => x.id === id)
    const key = choreKey(id, date)
    if (s.choreLog[key]) delete s.choreLog[key]
    else if (c) s.choreLog[key] = { kidId: choreKid(s, c, date), title: c.title, coins: c.coins }
  })
}
export function coinBalance(s, kidId) {
  const mine = (list) => list.filter((x) => x.kidId === kidId)
  const sum = (list, k = 'coins') => list.reduce((n, x) => n + (Number(x[k]) || 0), 0)
  return sum(mine(s.items.filter((it) => it.done))) + sum(mine(s.loopLog)) + sum(mine(Object.values(s.choreLog))) + sum(mine(Object.values(s.readLog))) - sum(mine(s.spends), 'cost') - sum(mine(Object.values(s.pending)))
}
export function redeem(kidId, rewardId) {
  let ok = false
  update((s) => {
    const r = s.rewards.find((x) => x.id === rewardId)
    if (!r || coinBalance(s, kidId) < r.cost) return
    s.spends.push({ id: uid(), kidId, title: r.title, cost: r.cost, date: today() })
    ok = true
  }, { undoable: true })
  return ok
}
// ---------- bookshelf and reading plans ----------
// { id, kidId, title, author, unit: pages | chapters, total, at, per, days, cover, look, doneOn, from }
export const readKey = (id, date) => `${id}|${date}`
export function readsFor(s, kidId, date) {
  return s.shelf.filter((b) => b.kidId === kidId).filter((b) => s.readLog[readKey(b.id, date)] || (!b.doneOn && b.days.includes(dow(date)) && date >= (b.from || '')))
    .map((b) => ({ ...b, log: s.readLog[readKey(b.id, date)] || null }))
}
export function toggleRead(id, date) {
  update((s) => {
    const b = s.shelf.find((x) => x.id === id)
    const key = readKey(id, date)
    if (!b) return
    const log = s.readLog[key]
    if (log) {
      b.at = Math.max(0, b.at - log.n)
      delete s.readLog[key]
      if (b.doneOn) { b.doneOn = null; s.books = s.books.filter((x) => x.id !== `shelf-${id}`) }
      return
    }
    const n = Math.min(b.per, b.total - b.at)
    if (n <= 0) return
    s.readLog[key] = { kidId: b.kidId, n, from: b.at, coins: lessonCoins(s) }
    b.at += n
    if (b.at >= b.total) finishBook(s, b, date)
  })
}
// A finished book goes straight into the Portfolio book log.
export function finishBook(s, b, date) {
  b.at = b.total
  b.doneOn = date
  s.books = s.books.filter((x) => x.id !== `shelf-${b.id}`)
  s.books.push({ id: `shelf-${b.id}`, kidId: b.kidId, title: b.title, author: b.author, amount: `${b.total} ${b.unit}`, date })
}
export function bookFinish(s, b) {
  if (b.doneOn || !b.days.length || !b.per) return null
  let left = Math.ceil((b.total - b.at) / b.per)
  let d = s.readLog[readKey(b.id, today())] ? today() : addDays(today(), -1)
  for (let i = 0; left > 0 && i < 4000; i++) { d = addDays(d, 1); if (b.days.includes(dow(d))) left-- }
  return d
}

// ---------- the board ----------
// Every lesson, chore and reading for one child on one day, each with a status: todo, doing or done.
export const partOf = (min) => (min < 720 ? 'morning' : min < 1020 ? 'afternoon' : 'evening')
export const timerKey = (date, id) => `${date}|${id}`
export function boardFor(s, kidId, date, extra = 0) {
  const isToday = date === today()
  const out = dayPlan(s, kidId, date, extra).map((e) => ({ ...e, type: 'lesson', id: e.itemId || (e.kind === 'loopdone' ? `log:${e.logId}` : `loop:${e.subjectId}`), tid: e.itemId || `loop:${e.subjectId}`, part: partOf(e.start), coins: lessonCoins(s) }))
  if (isToday) {
    const late = s.items.filter((it) => it.kidId === kidId && it.date < date && (!it.done || it.doneOn === date))
    late.forEach((it) => { const l = itemLabel(s, it); const sub = s.subjects.find((x) => x.id === it.subjectId); out.push({ type: 'lesson', kind: 'item', id: it.id, tid: it.id, itemId: it.id, subjectId: it.subjectId, lessonId: it.lessonId || null, subject: l.subject, title: l.title, color: l.color, done: !!it.done, late: it.date, mins: it.mins || sub?.minutes || DEFAULT_MIN, part: null, coins: lessonCoins(s) }) })
  }
  out.forEach((e) => { const sub = s.subjects.find((x) => x.id === e.subjectId); const it = e.itemId && s.items.find((x) => x.id === e.itemId); e.cover = sub?.cover || null; e.curriculum = sub?.curriculum || ''; e.steps = it?.steps || []; e.score = it?.score ?? null; e.note = it?.note || '' })
  readsFor(s, kidId, date).forEach((b) => { const from = b.log ? b.log.from : b.at; const n = b.log ? b.log.n : Math.min(b.per, b.total - b.at); out.push({ type: 'read', id: `read:${b.id}`, tid: `read:${b.id}`, book: b, subject: b.title, title: b.unit === 'chapters' ? (n === 1 ? `Chapter ${from + 1}` : `Chapters ${from + 1} to ${from + n}`) : `Pages ${from + 1} to ${from + n}`, done: !!b.log, mins: 20, part: null, coins: lessonCoins(s), steps: [] }) })
  choresFor(s, kidId, date).forEach((c) => out.push({ type: 'chore', id: `chore:${c.id}`, tid: `chore:${c.id}`, chore: c, subject: c.title, title: '', done: c.done, late: c.once && c.once < date && !c.done ? c.once : null, mins: 0, part: c.part || null, coins: c.coins, steps: [], next: (c.turns || []).length > 1 && !c.once ? choreKid(s, c, date, 1) : null }))
  return out.map((e) => { const t = s.timers[timerKey(date, e.tid)]; return { ...e, kidId, pending: !!s.pending[timerKey(date, e.tid)], timer: t || null, status: e.done ? 'done' : t?.on ? 'doing' : 'todo' } })
}
export const timerSecs = (t, now = Date.now()) => (t ? Math.max(0, Math.round((t.spent || 0) + (t.at ? (now - t.at) / 1000 : 0))) : 0)
// action: start, pause, clear (back to do) or stop (finished). Time already spent is kept.
export function setTimer(date, tid, action) {
  update((s) => {
    const key = timerKey(date, tid)
    const t = s.timers[key]
    if (!t && action !== 'start') return
    const spent = timerSecs(t)
    s.timers[key] = { on: action === 'start' || action === 'pause', at: action === 'start' ? Date.now() : null, spent }
    const old = addDays(today(), -30)
    Object.keys(s.timers).forEach((k) => k.slice(0, 10) < old && delete s.timers[k])
  })
}
// Check one card on or off, whatever kind it is.
export function flipCard(e, date) {
  if (e.type === 'chore') toggleChore(e.chore.id, date)
  else if (e.type === 'read') toggleRead(e.book.id, date)
  else if (e.kind === 'loop') completeLoop(e.kidId, e.subjectId)
  else if (e.kind === 'loopdone') undoLoop(e.logId)
  else toggleItem(e.itemId)
}
// ---------- a parent's OK ----------
// With approvals on, coins from a child's own check-off wait until a parent says yes.
export function setPending(date, e, on) {
  update((s) => { const key = timerKey(date, e.tid); if (on) s.pending[key] = { kidId: e.kidId, title: [e.subject, e.title].filter(Boolean).join(', '), coins: e.coins }; else delete s.pending[key] })
}
export function approve(keys) { update((s) => keys.forEach((k) => delete s.pending[k])) }
export function sendBack(key) {
  const p = state.pending[key]
  if (!p) return
  const date = key.slice(0, 10), tid = key.slice(11)
  const e = boardFor(state, p.kidId, date).find((x) => x.tid === tid && x.done)
  if (e) flipCard(e, date)
  approve([key])
}
export function saveScore(itemId, score) { update((s) => { const it = s.items.find((x) => x.id === itemId); if (it) it.score = score }) }
export const LETTERS = [[90, 'A'], [80, 'B'], [70, 'C'], [60, 'D'], [0, 'F']]
export const letterFor = (n) => LETTERS.find(([min]) => n >= min)[1]
// One line per subject: lessons finished and the average of the scores a parent entered.
export function gradesFor(s, kidId, from, to) {
  const rows = {}
  completedLog(s, kidId, from, to).forEach((e) => { (rows[e.subject] ||= { subject: e.subject, curriculum: e.curriculum, lessons: 0, scores: [] }).lessons++ })
  s.items.filter((it) => it.kidId === kidId && it.done && Number.isFinite(it.score) && (it.doneOn || it.date) >= from && (it.doneOn || it.date) <= to).forEach((it) => rows[itemLabel(s, it).subject]?.scores.push(it.score))
  return Object.values(rows).map((r) => ({ ...r, avg: r.scores.length ? Math.round(r.scores.reduce((a, b) => a + b, 0) / r.scores.length) : null })).sort((a, b) => a.subject.localeCompare(b.subject))
}
export function saveSteps(itemId, steps, note) {
  update((s) => { const it = s.items.find((x) => x.id === itemId); if (it) { it.steps = steps; it.note = note } })
}
export function dayProgress(s, kidId, date) {
  const all = boardFor(s, kidId, date)
  return { total: all.length, done: all.filter((x) => x.done).length }
}

// ---------- each child's color ----------
export const TINTS = [
  { id: 'sky', name: 'Sky', bg: '#d3e6fb', deep: '#2460a7' }, { id: 'rose', name: 'Rose', bg: '#fbdadf', deep: '#ad3553' },
  { id: 'gold', name: 'Gold', bg: '#fbe7b8', deep: '#8a5f06' }, { id: 'mint', name: 'Mint', bg: '#cdeedd', deep: '#1c7153' },
  { id: 'lilac', name: 'Lilac', bg: '#e3dcfa', deep: '#5d42b0' }, { id: 'clay', name: 'Clay', bg: '#f9dcc7', deep: '#9c4c19' },
  { id: 'lagoon', name: 'Lagoon', bg: '#c8ecee', deep: '#0d6b73' }, { id: 'moss', name: 'Moss', bg: '#e2ebc3', deep: '#566312' },
]
export function tintOf(s, kid) {
  return TINTS.find((t) => t.id === kid?.tint) || TINTS[Math.max(0, s.kids.findIndex((k) => k.id === kid?.id)) % TINTS.length]
}
