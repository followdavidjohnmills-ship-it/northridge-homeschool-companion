// A made-up family for looking around and for demos. Dates are laid out around today.
import { addDays, addSubject, blankState, dow, isSchoolDay, markPresent, scheduleSubject, today } from './store.js'

export function sampleFamily() {
  const T = today()
  const s = blankState()
  s.setupDone = true
  s.family.sample = true
  s.family.yearEnd = addDays(T, 150)
  if (s.family.yearStart > addDays(T, -40)) s.family.yearStart = addDays(T, -40)
  s.kids = [{ id: 'k1', nick: 'Rocket', avatar: 'b2', grade: '5', tint: 'sky' }, { id: 'k2', nick: 'Sunny', avatar: 'g1', grade: '3', tint: 'rose' }, { id: 'k3', nick: 'Bean', avatar: 'n1', grade: '1', tint: 'gold' }]
  const wk = [1, 2, 3, 4, 5]
  const add = (kidId, name, curriculum, days, start, total, minutes) => {
    const sub = addSubject(s, { kidId, name, curriculum, days, mode: 'fixed', plan: { type: 'numbered', label: 'Lesson', start, total } })
    sub.minutes = minutes
    s.items = s.items.filter((it) => it.subjectId !== sub.id)
    scheduleSubject(s, sub, addDays(T, -26))
  }
  add('k1', 'Math', 'Paige', wk, 41, 120, 45); add('k1', 'Science', 'Paige', [1, 3, 5], 12, 60, 40); add('k1', 'History', 'Story of the World', [2, 3, 4], 9, 42, 30)
  add('k2', 'Math', 'Paige', wk, 38, 120, 35); add('k2', 'English', 'Paige', wk, 30, 120, 30); add('k2', 'Art', 'Our own plan', [3, 5], 4, 30, 40)
  add('k3', 'Reading', 'All About Reading', wk, 22, 60, 20); add('k3', 'Math', 'Singapore Math', wk, 18, 90, 20); add('k3', 'Nature Study', 'Our own plan', [1, 3], 6, 36, 30)
  s.items.forEach((it) => { if (it.date < T) { it.done = true; it.doneOn = it.date; it.coins = 2; markPresent(s, it.kidId, it.date) } })
  const now = (kidId, name) => { const sub = s.subjects.find((x) => x.kidId === kidId && x.name === name); return s.items.find((it) => it.subjectId === sub.id && it.date === T) }
  const all = [0, 1, 2, 3, 4, 5, 6], back = addDays(T, -26)
  s.chores = [
    { id: 'c1', kidId: 'k1', title: 'Unload the dishwasher', coins: 1, days: all, once: null, from: back, turns: ['k1', 'k2'], part: 'evening' },
    { id: 'c2', kidId: 'k2', title: 'Feed the dog', coins: 1, days: all, once: null, from: back, part: 'morning' },
    { id: 'c3', kidId: 'k3', title: 'Pick up toys', coins: 1, days: all, once: null, from: back, part: 'evening' },
    { id: 'c4', kidId: 'k1', title: 'Library books due', coins: 1, days: [], once: T, from: back },
  ]
  s.rewards = [{ id: 'r1', title: 'Pick the movie', cost: 15 }, { id: 'r2', title: 'Stay up 30 minutes', cost: 60 }, { id: 'r3', title: 'Ice cream trip', cost: 120 }]
  s.shelf = [
    { id: 'b1', kidId: 'k1', title: 'Treasure Island', author: 'R. L. Stevenson', unit: 'chapters', total: 34, at: 19, per: 1, days: wk, look: 0, from: back, doneOn: null },
    { id: 'b2', kidId: 'k2', title: 'The Secret Garden', author: 'F. H. Burnett', unit: 'chapters', total: 27, at: 11, per: 1, days: wk, look: 2, from: back, doneOn: null },
    { id: 'b3', kidId: 'k3', title: 'Peter Rabbit', author: 'Beatrix Potter', unit: 'pages', total: 60, at: 40, per: 10, days: wk, look: 5, from: back, doneOn: null },
  ]
  const old = [['k1', 'The Jungle Book'], ['k1', 'Robin Hood'], ['k1', 'Swiss Family Robinson'], ['k1', 'Black Beauty'], ['k2', 'Heidi'], ['k2', 'A Little Princess'], ['k2', 'Pinocchio'], ['k3', 'The Three Bears'], ['k3', 'Jack and the Beanstalk'], ['k3', 'Benjamin Bunny'], ['k3', 'The Little Red Hen']]
  s.books = old.map(([kidId, title], i) => ({ id: `o${i}`, kidId, title, author: '', amount: '', date: addDays(T, -30 - i * 5) }))
  s.notes = [{ id: 'n1', text: 'Dentist at 2, bring the library books', look: 0, on: T }, { id: 'n2', text: 'Grandma visits Saturday', look: 2, on: addDays(T, -1) }]
  ;['Tacos', 'Chicken soup', 'Homemade pizza', 'Spaghetti', 'Breakfast for dinner'].forEach((x, i) => { s.meals[addDays(T, i)] = { dinner: x } })
  s.grocery = ['Tortillas', 'Milk', 'Glue sticks', 'Apples'].map((t, i) => ({ id: `g${i}`, t, done: i === 1 }))
  s.items.forEach((it, i) => { if (it.done && i % 4 === 0) it.score = 82 + ((i * 7) % 17) })
  let fri = T; while (dow(fri) !== 5) fri = addDays(fri, 1)
  s.trips = [{ id: 't1', place: 'Science museum', notes: '', date: addDays(fri, 7), kids: ['k1', 'k2', 'k3'] }]
  if (isSchoolDay(s, T)) {
    const spent = (id, sec) => { s.timers[`${T}|${id}`] = { on: false, at: null, spent: sec } }
    for (const it of [now('k3', 'Reading'), now('k3', 'Math'), now('k2', 'Math')]) if (it) { it.done = true; it.doneOn = T; it.coins = 2; markPresent(s, it.kidId, T); spent(it.id, it.kidId === 'k2' ? 1980 : 1140) }
    s.choreLog[`c2|${T}`] = { kidId: 'k2', title: 'Feed the dog', coins: 1 }
    const m = now('k1', 'Math')
    if (m) { m.steps = [{ t: 'Warm up problems', done: true }, { t: 'Practice set A', done: false }, { t: 'Check with a grown up', done: false }]; s.timers[`${T}|${m.id}`] = { on: true, at: Date.now(), spent: 1290 } }
    const e = now('k2', 'English')
    if (e) s.timers[`${T}|${e.id}`] = { on: true, at: Date.now(), spent: 400 }
  }
  return s
}
