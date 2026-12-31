// The day schedule Today (look 4, picked Dec 15): seeded family, fixed clock at 9:40 am, phone and laptop.
// Run: npm run build, serve dist on 4174, then node tests/day-schedule.mjs
import { createRequire } from 'node:module'
const require = createRequire('/home/claude/tools/node_modules/')
const { chromium } = require('playwright-core')
const URL0 = process.argv[2] || 'http://127.0.0.1:4174/'
const OUT = process.argv[3] || '/tmp/nhc-shots'
let pass = 0, fail = 0
const check = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n) } else { fail++; console.log('FAIL', n, typeof x === 'string' ? x.slice(0, 300) : JSON.stringify(x).slice(0, 300)) } }
const WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']
const T = '2026-12-15'
const sub = (id, kidId, name, color, plan, minutes, mode = 'fixed') => ({ id, kidId, name, color, curriculum: '', mode, days: [1, 2, 3, 4, 5], plan, minutes })
const subjects = [
  sub('m1', 'k1', 'Math', '#2447c6', { type: 'list', list: ['Lesson 41: Multiplying by 10', 'Lesson 42: Two digit multiplication', 'Lesson 43: Estimating products', 'Lesson 44: Word problems', 'Lesson 45: Review'] }, 45),
  sub('r1', 'k1', 'Reading', '#b4571d', { type: 'list', list: ["Charlotte's Web, chapter 4", "Charlotte's Web, chapter 5", "Charlotte's Web, chapter 6", "Charlotte's Web, chapter 7", "Charlotte's Web, chapter 8"] }, 30),
  sub('l1', 'k1', 'Language Arts', '#8a3fb0', { type: 'list', list: ['Lesson 17: Nouns', 'Lesson 18: Commas in a list', 'Lesson 19: Verbs', 'Lesson 20: Adjectives', 'Lesson 21: Review'] }, 30),
  sub('a1', 'k1', 'Art', '#c2334d', { type: 'list', list: ['Watercolor sky', 'Color wheel', 'Self portrait'] }, 30, 'loop'),
  sub('m2', 'k2', 'Math', '#2447c6', { type: 'numbered', start: 16, label: 'Lesson' }, 30),
  sub('p2', 'k2', 'Phonics', '#c2334d', { type: 'numbered', start: 28, label: 'Lesson' }, 30),
  sub('h2', 'k2', 'History', '#6b7a12', { type: 'list', list: ['Ancient Egypt: the Nile', 'Ancient Egypt: pyramids', 'Ancient Egypt: writing', 'Ancient Egypt: daily life', 'Ancient Egypt: review'] }, 45),
]
const items = []
for (const s of subjects.filter((x) => x.mode === 'fixed')) WEEK.forEach((d, i) => items.push({ id: `${s.id}-${i}`, kidId: s.kidId, subjectId: s.id, n: i, date: d, done: d < T || (d === T && (s.id === 'm1' || s.id === 'r1' || s.id === 'm2')), doneOn: null }))
items.find((x) => x.id === 'p2-0').done = false // Bug's Monday phonics is left over
items.push({ id: 'mk1', kidId: 'k1', lessonId: 'L1', date: T, done: false })
const state = { v: 1, setupDone: true, family: { rhythm: 'structured', schoolDays: [1, 2, 3, 4, 5], yearStart: '2026-08-10', yearEnd: '2027-05-28', goalDays: 180, holidays: [], autoAttend: true, view: 'day', lifeMode: 'stack', showLinks: true, state: 'FL', dayStart: '08:30', gapMin: 10 },
  kids: [{ id: 'k1', nick: 'Scout', avatar: 'g1', grade: '3' }, { id: 'k2', nick: 'Bug', avatar: 'b2', grade: '1' }],
  subjects, items, loop: { k1: { perDay: 1, order: ['a1'], next: 0, pos: {} }, k2: { perDay: 1, order: [], next: 0, pos: {} } }, loopLog: [], attendance: { 'k1|2026-12-15': { hours: 0 } }, books: [], trips: [], samples: [],
  lessons: [{ id: 'L1', kidId: 'k1', mode: 'own', status: 'approved', createdOn: T, minutes: 45, lesson: { subject: 'Science', title: 'How volcanoes erupt', grade: '3', steps: [] }, source: { label: 'Your own topic' } }], results: [] }

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const errs = []
for (const [w, h, tag] of [[390, 844, 'phone'], [1366, 900, 'laptop']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: tag === 'phone', isMobile: tag === 'phone', timezoneId: 'America/New_York' })
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errs.push(`${tag}: ${e}`))
  await p.clock.setFixedTime(new Date('2026-12-15T09:40:00-05:00'))
  await p.addInitScript((s) => { if (!localStorage.getItem('nhc.v1')) localStorage.setItem('nhc.v1', JSON.stringify(s)) }, state)
  await p.goto(URL0 + '#today'); await p.waitForSelector('.sched-col')
  await p.waitForTimeout(400)
  await p.screenshot({ path: `${OUT}/${tag}-today.jpg`, type: 'jpeg', quality: 85 })
  await p.screenshot({ path: `${OUT}/${tag}-today-full.jpg`, type: 'jpeg', quality: 80, fullPage: true })
  const cols = p.locator('.sched-col')
  check(`${tag}: one column per child`, await cols.count() === 2)
  const scout = cols.nth(0), bug = cols.nth(1)
  check(`${tag}: Scout has 5 blocks (3 lessons, made lesson, loop)`, await scout.locator('.blk').count() === 5, String(await scout.locator('.blk').count()))
  const tm = (loc) => loc.getAttribute('data-time')
  const first = await scout.locator('.blk').first()
  check(`${tag}: Math first at 8:30 for 45 minutes`, /Math/.test(await first.innerText()) && await tm(first) === '8:30 to 9:15')
  const times = await scout.locator('.blk').evaluateAll((els) => els.map((e) => e.dataset.time))
  check(`${tag}: lessons fall in order with a 10 minute break`, times.join('|') === '8:30 to 9:15|9:25 to 9:55|10:05 to 10:35|10:45 to 11:30|11:40 to 12:10', times)
  check(`${tag}: now line at 9:40`, await p.locator('.now-line').count() === 1 && /9:40/.test(await p.locator('.now-line').getAttribute('aria-label')))
  check(`${tag}: left from earlier shows Bug's Monday phonics`, /Phonics[\s\S]*Bug, Mon, Dec 14/.test(await p.locator('.late').innerText()))
  check(`${tag}: today is marked in the week`, /15/.test(await p.locator('.cal-day.is-today.on').innerText()))
  const sc = await p.locator('.sched-scroll').evaluate((e) => [e.scrollWidth, e.clientWidth])
  check(`${tag}: no sideways scroll with two kids`, sc[0] <= sc[1] + 1, sc)
  // check off Language Arts
  const la = scout.locator('.blk', { hasText: 'Language Arts' })
  await la.locator('.check').click()
  check(`${tag}: check off`, await la.evaluate((e) => e.classList.contains('done')) && /3 of 5 done/.test(await p.locator('.sched-kid').first().innerText()))
  await la.locator('.check').click()
  // move Language Arts to 1:00 today only
  await la.locator('.blk-open').click(); await p.waitForSelector('.modal')
  await p.screenshot({ path: `${OUT}/${tag}-sheet.jpg`, type: 'jpeg', quality: 80 })
  await p.locator('.modal input[type=time]').fill('13:00')
  await p.locator('.modal button', { hasText: 'Save time' }).click(); await p.waitForTimeout(250)
  check(`${tag}: lesson moved to 1:00`, await tm(scout.locator('.blk', { hasText: 'Language Arts' })) === '1:00 to 1:30')
  const st1 = await p.evaluate(() => JSON.parse(localStorage.getItem('nhc.v1')))
  check(`${tag}: only today's lesson got the time`, st1.items.find((i) => i.id === 'l1-1').time === '13:00' && !st1.subjects.find((x) => x.id === 'l1').time)
  check(`${tag}: the next lesson moved up into the gap`, await tm(scout.locator('.blk', { hasText: 'Science' })) === '10:05 to 10:50')
  // Math at 8:00 every day
  await scout.locator('.blk', { hasText: 'Math' }).locator('.blk-open').click(); await p.waitForSelector('.modal')
  await p.locator('.modal input[type=time]').fill('08:00')
  await p.locator('.modal .switch-row input').check()
  await p.locator('.modal button', { hasText: 'Save time' }).click(); await p.waitForTimeout(250)
  await p.locator('.cal-day', { hasText: '17' }).click(); await p.waitForTimeout(250)
  check(`${tag}: another day shows, with a way back`, /December 17/.test(await p.locator('.cal-head').innerText()) && await p.locator('.cal-head button', { hasText: 'Back to today' }).count() === 1)
  check(`${tag}: Math is at 8:00 on Thursday too`, await tm(cols.nth(0).locator('.blk', { hasText: 'Math' })) === '8:00 to 8:45')
  check(`${tag}: no now line and no Life happened on another day`, await p.locator('.now-line').count() === 0 && await p.locator('.cal-actions button', { hasText: 'Life happened' }).count() === 0)
  await p.locator('.cal-head button', { hasText: 'Back to today' }).click(); await p.waitForTimeout(200)
  // Life happened for Bug only
  await p.locator('.cal-actions button', { hasText: 'Life happened' }).click(); await p.waitForSelector('.modal')
  await p.locator('.modal .btn', { hasText: 'Bug' }).click(); await p.waitForTimeout(250)
  const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('nhc.v1')))
  check(`${tag}: Life happened moves only Bug`, st2.items.filter((i) => i.kidId === 'k2' && !i.done && i.date <= '2026-12-15').length === 0 && st2.items.find((i) => i.id === 'l1-1').date === '2026-12-15')
  await p.locator('.toast button').click(); await p.waitForTimeout(200)
  // Snap work for Scout
  await p.locator('.cal-actions button', { hasText: 'Snap work' }).click(); await p.waitForSelector('.modal')
  check(`${tag}: Snap work opens with a choice of child`, /Snap a work sample/.test(await p.locator('.modal').innerText()) && await p.locator('.modal select').first().count() === 1)
  await p.keyboard.press('Escape'); await p.waitForTimeout(150)
  if (await p.locator('.modal').count()) await p.locator('.modal header .icon-btn').click()
  // present
  const pres = p.locator('.sched-kid').nth(1).locator('.present')
  await pres.click()
  check(`${tag}: Mark present`, /Present/.test(await pres.innerText()))
  // school start
  await p.locator('.sched-corner').click(); await p.waitForSelector('.modal')
  await p.locator('.modal input[type=time]').fill('09:00')
  await p.locator('.modal button', { hasText: 'Save' }).click(); await p.waitForTimeout(250)
  check(`${tag}: changing when school starts moves the day`, await tm(cols.nth(1).locator('.blk').first()) === '9:00 to 9:30', await tm(cols.nth(1).locator('.blk').first()))
  // loop subject: next up checks off
  const art = scout.locator('.blk', { hasText: /^Art/ })
  await art.locator('.check').click(); await p.waitForTimeout(200)
  const st3 = await p.evaluate(() => JSON.parse(localStorage.getItem('nhc.v1')))
  check(`${tag}: the loop subject checks off`, st3.loopLog.length === 1 && await scout.locator('.blk.done', { hasText: /^Art/ }).count() === 1)
  await scout.locator('.blk.done', { hasText: /^Art/ }).locator('.check').click()
  // keyboard focus visible
  await p.locator('.blk .check').first().focus(); await p.keyboard.press('Tab')
  const ring = await p.evaluate(() => { const e = document.activeElement; const c = getComputedStyle(e); return [e.className, c.outlineStyle, c.outlineOffset] })
  check(`${tag}: keyboard focus ring shows inside the block`, ring[1] !== 'none' && ring[2] === '-3px', ring)
  await p.screenshot({ path: `${OUT}/${tag}-after.jpg`, type: 'jpeg', quality: 80 })
  await ctx.close()
}
check('no page errors', errs.length === 0, errs.join(' | '))
console.log(`schedule: ${pass} passed, ${fail} failed`)
await browser.close()
