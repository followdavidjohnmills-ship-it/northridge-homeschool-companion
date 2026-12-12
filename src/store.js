// All family data lives on the parent's own device (localStorage for records,
// IndexedDB for photos). Nothing is sent to a server in v1.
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
const lessonLimit = (sub) => (sub.plan?.type === 'list' ? sub.plan.list.length : Infinity)

// Lay a subject's remaining lessons onto its days, from a date to the end of the school year.
export function scheduleSubject(s, sub, from) {
  s.items = s.items.filter((it) => !(it.subjectId === sub.id && !it.done && it.date >= from))
  if (sub.mode === 'loop') { s.items = s.items.filter((it) => it.subjectId !== sub.id || it.done); return }
  let idx = s.items.filter((it) => it.subjectId === sub.id).length
  const limit = lessonLimit(sub)
  let d = from
  if (!isSlot(s, sub, d)) d = nextSlot(s, sub, addDays(d, -0))
  const end = s.family.yearEnd
  for (let guard = 0; guard < 400 && d <= end && idx < limit; guard++) {
    s.items.push({ id: uid(), kidId: sub.kidId, subjectId: sub.id, n: idx, date: d, done: false, doneOn: null })
    idx++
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
    if (it.done && s.family.autoAttend) markPresent(s, it.kidId, today())
  })
}
export function itemsFor(s, kidId, date) {
  return s.items.filter((it) => it.kidId === kidId && it.date === date).sort((a, b) => subIndex(s, a) - subIndex(s, b))
}
const subIndex = (s, it) => s.subjects.findIndex((x) => x.id === it.subjectId)
export function overdueFor(s, kidId, date) {
  return s.items.filter((it) => it.kidId === kidId && !it.done && it.date < date).sort((a, b) => (a.date < b.date ? -1 : 1))
}
export function itemLabel(s, it) {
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
    s.loopLog.push({ id: uid(), kidId, subjectId, name: sub.name, title: lessonTitle(sub, idx), date: today() })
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
