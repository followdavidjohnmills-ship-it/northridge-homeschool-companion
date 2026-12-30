// The board, timers, checklists, turns, bookshelf and month view (Dec 30), on the sample family.
// Run: npm run build, serve dist on 4174, then node tests/board.mjs
import { createRequire } from 'node:module'
const require = createRequire('/home/claude/tools/node_modules/')
const { chromium } = require('playwright-core')
const APP = process.argv[2] || 'http://127.0.0.1:4174/'
const W = Number(process.env.W || 1366), H = Number(process.env.H || 860)
let pass = 0, fail = 0
const check = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n) } else { fail++; console.log('FAIL', n, String(x).slice(0, 300)) } }
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 800, isMobile: W < 800, timezoneId: 'America/New_York' })
const p = await ctx.newPage(); p.setDefaultTimeout(6000)
const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.clock.install({ time: new Date('2026-12-30T10:00:00-05:00') })
const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('nhc.v1')))
const col = (c) => p.locator(`.bcol.${c}`)
const card = (id, c) => (c ? col(c) : p).locator(`[data-card="${id}"]`)
const wide = async () => (await p.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth))) - W
const settle = () => p.waitForTimeout(200)
const T = '2026-12-30'

await p.goto(APP); await p.locator('button', { hasText: 'sample family' }).click(); await p.waitForSelector('.bcols')
let s = await st()
const item = (kid, name) => s.items.find((i) => i.date === T && i.kidId === kid && i.subjectId === s.subjects.find((x) => x.kidId === kid && x.name === name).id)
const sci = item('k1', 'Science').id, mathId = item('k1', 'Math').id
check('three columns with cards in each', (await Promise.all(['todo', 'doing', 'done'].map((c) => col(c).locator('.bcard').count()))).every((n) => n > 0))
check('fits the screen', await wide() <= 0, await wide())
// timer
check('a card in Doing counts down', /^\d+:\d\d$/.test(await card(mathId, 'doing').locator('.tclock').innerText()))
await card(sci, 'todo').locator('.tbtn').click(); await settle()
check('play moves a card to Doing', await card(sci, 'doing').count() === 1)
await p.clock.runFor(65000)
check('the timer runs', await card(sci, 'doing').locator('.tclock').innerText().then((x) => /^38:5\d$/.test(x)))
await card(sci).locator('.tbtn').click(); await settle(); const held = await card(sci).locator('.tclock').innerText(); await p.clock.runFor(30000)
check('pause holds the time', await card(sci).locator('.tclock').innerText() === held, held)
await p.reload(); await p.waitForSelector('.bcols')
check('a reload keeps the card and its time', await card(sci, 'doing').locator('.tclock').innerText() === held)
await card(sci).locator('.tbtn').click(); await p.clock.runFor(40 * 60000)
check('extra time shows as over', /^\+/.test(await card(sci).locator('.tclock').innerText()) && await card(sci).locator('.over').count() === 1)
await card(sci).locator('.check').click(); await settle()
check('checking off moves it to Done with the minutes', await card(sci, 'done').count() === 1 && /4\d min/.test(await card(sci).innerText()), await card(sci).innerText())
// drag
if (W > 800) {
  const drag = async (from, to) => { const a = await from.boundingBox(), b = await to.boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + 60); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2 + 20, a.y + 70, { steps: 4 }); await p.mouse.move(b.x + b.width / 2, b.y + 40, { steps: 8 }); await p.mouse.up(); await p.clock.runFor(400); await settle() }
  await drag(card(sci), col('todo').locator('header').first())
  check('drag back to To do undoes it', await card(sci, 'todo').count() === 1 && !(await st()).items.find((i) => i.id === sci).done)
  await drag(card(sci), col('done').locator('header').first())
  check('drag to Done checks it off', (await st()).items.find((i) => i.id === sci).done)
}
// checklist
await card(mathId).locator('.bcard-main').click(); await p.getByLabel('Add a step').fill('Read page 40'); await p.locator('.add-step button').click()
await p.locator('.step', { hasText: 'Practice set A' }).locator('.check').click(); await p.keyboard.press('Escape'); await settle()
check('checklist saves and shows on the card', /2 of 4/.test(await card(mathId).innerText()), await card(mathId).innerText())
// not today
await card(mathId).locator('.bcard-main').click(); await p.locator('.modal button', { hasText: 'Not today' }).click(); await settle()
check('Not today moves it to the next school day', (await st()).items.find((i) => i.id === mathId).date === '2026-12-31')
await p.locator('.toast button').click(); await settle()
check('and Undo brings it back', await card(mathId).count() === 1)
// turns
check('a shared chore says whose turn is next', /Sunny next week/.test(await card('chore:c1').innerText()))
await p.locator('.strip button').last().click(); await settle()
check('next week it belongs to Sunny', /Sunny/.test(await card('chore:c1').locator('header').innerText()) && /Rocket next week/.test(await card('chore:c1').innerText()))
await card('chore:c1').locator('.check').click(); await settle()
check('a chore cannot be checked off ahead of time', !(await st()).choreLog['c1|2027-01-06'])
await p.locator('.go-today').click(); await settle()
// filters
await p.locator('.part.morning').click(); await settle()
check('Morning hides evening chores', await card('chore:c3').count() === 0 && await card('chore:c2').count() === 1)
await p.locator('.part.morning').click()
await p.locator('.kidring', { hasText: 'Bean' }).click(); await settle()
check('one child at a time', (await p.locator('.bcard header b').allInnerTexts()).every((x) => x === 'Bean'))
// finish Bean's day
for (let i = 0; i < 8 && await col('todo').locator('.bcard').count(); i++) { await col('todo').locator('.bcard .check').first().click(); await settle() }
check('finishing the day gets a celebration', await p.locator('.party').count() === 1)
await p.clock.runFor(3000); check('and it goes away', await p.locator('.party').count() === 0)
s = await st()
check('reading from the board moves the book along', s.shelf.find((b) => b.id === 'b3').at === 50, s.shelf.find((b) => b.id === 'b3').at)
// bookshelf
await p.goto(APP + '#books'); await p.waitForSelector('.lib')
check('Books fits the screen', await wide() <= 0)
const bean = p.locator('[data-lib=k3]')
await bean.locator('.lib-cover').first().click(); await p.getByLabel('Each time').fill('20'); await p.locator('.modal .btn.primary').click(); await settle()
await bean.locator('.lib-book .btn').click(); await settle() // undo today's 10
check('undoing today takes the pages back', (await st()).shelf.find((b) => b.id === 'b3').at === 40)
await bean.locator('.lib-book .btn').click(); await settle()
s = await st()
check('the last pages finish the book and log it', s.shelf.find((b) => b.id === 'b3').doneOn === T && s.books.filter((b) => b.id === 'shelf-b3').length === 1 && await bean.locator('.spine').count() === 5)
await bean.locator('.lib-add').click(); await p.getByLabel('Title').fill('Winnie'); await p.getByLabel('How many pages').fill('100'); await p.locator('.modal .btn.primary').click(); await settle()
// 100 pages, 10 a day on weekdays starting today: Dec 30, 31, Jan 1, 4 to 8, 11, 12
check('a new book gets the right finish date', /Done by Jan 12/.test(await bean.locator('.lib-book').innerText()), await bean.locator('.lib-book').innerText())
// week and month
await p.goto(APP + '#week'); await p.waitForSelector('.week-grid')
check('Week groups lessons by child', await p.locator('.wk-kid').count() >= 12 && await wide() <= 0)
await p.locator('.views button', { hasText: 'Month' }).click(); await p.waitForSelector('.mo-grid')
check('Month shows bars and stars', await p.locator('.mo-bar').count() > 20 && await p.locator('.mo-n svg').count() > 5 && await wide() <= 0)
await p.locator('.mo-day.now').click(); await settle()
check('tapping a day opens its board', await p.locator('.bcols').count() === 1)
// own family
await p.locator('.sample-bar button').click(); await settle()
check('Start my own clears the sample', await p.locator('.setup').count() === 1 && (await st()).kids.length === 0)
check('no page errors', errs.length === 0, errs.join(' | '))
console.log(`board (${W}): ${pass} passed, ${fail} failed`)
await browser.close()
process.exit(fail ? 1 : 0)
