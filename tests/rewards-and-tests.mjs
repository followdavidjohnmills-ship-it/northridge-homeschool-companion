// Chores, coins, rewards, finish dates, free tests and the Northridge mark (Dec 30).
// Run: npm run build, serve dist on 4174, then node tests/rewards-and-tests.mjs
import { createRequire } from 'node:module'
const require = createRequire('/home/claude/tools/node_modules/')
const { chromium } = require('playwright-core')
const APP = process.argv[2] || 'http://127.0.0.1:4174/'
const W = Number(process.env.W || 1366), H = Number(process.env.H || 860)
let pass = 0, fail = 0
const check = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n) } else { fail++; console.log('FAIL', n, String(x).slice(0, 300)) } }
const T = '2026-12-30' // a Wednesday
const days = [1, 2, 3, 4, 5]
// An older save: no chores, rewards or coins anywhere in it.
const state = { v: 1, setupDone: true, family: { rhythm: 'structured', schoolDays: days, yearStart: '2026-08-10', yearEnd: '2027-05-28', view: 'day', goalDays: 180, holidays: [], autoAttend: true, lifeMode: 'shift', showLinks: true, state: 'FL' },
  kids: [{ id: 'k1', nick: 'Scout', avatar: 'g1', grade: '3' }, { id: 'k2', nick: 'Bug', avatar: 'b2', grade: '1' }],
  subjects: [{ id: 'm1', kidId: 'k1', name: 'Math', color: '#2447c6', curriculum: 'Saxon Math', mode: 'fixed', days, plan: { type: 'numbered', start: 1, label: 'Lesson' } }],
  items: [{ id: 'i0', kidId: 'k1', subjectId: 'm1', n: 0, date: '2026-12-29', done: true, doneOn: '2026-12-29' }, { id: 'i1', kidId: 'k1', subjectId: 'm1', n: 1, date: T, done: false }], loop: {}, loopLog: [], attendance: {}, books: [], trips: [], samples: [], lessons: [], results: [] }
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 800, isMobile: W < 800, timezoneId: 'America/New_York' })
const p = await ctx.newPage(); p.setDefaultTimeout(6000)
const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.clock.setFixedTime(new Date(`${T}T10:00:00-05:00`))
await p.addInitScript((s) => { if (!localStorage.getItem('nhc.v1')) localStorage.setItem('nhc.v1', JSON.stringify(s)) }, state)
const go = async (h) => { await p.goto(APP + h); await p.waitForTimeout(350) }
const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('nhc.v1')))
const coins = async (id) => parseInt(await p.locator(`[data-kid=${id}] .reward-head .coins`).innerText(), 10)
const shot = (n) => p.screenshot({ path: `/tmp/nhc-shots/${n}-${W}.png` })
const wide = async () => (await p.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth))) - W

await go('#rewards')
check('an older save opens and starts at 0 coins', await coins('k1') === 0)
const add = async (title, setup) => { await p.locator('.btn', { hasText: 'Add a chore' }).click(); await p.getByLabel('Chore, routine or errand').fill(title); await setup?.(); await p.locator('.modal .btn.primary').click(); await p.waitForTimeout(120) }
await add('Feed the dog')
await add('Library books due', async () => { await p.locator('.modal .seg button', { hasText: 'Just once' }).click(); await p.getByLabel('Which day').fill('2026-12-29') })
await add('Make the bed', async () => { await p.getByLabel('Who does it').selectOption('k2') })
await p.locator('.btn', { hasText: 'Add a reward' }).click(); await p.getByLabel('Reward', { exact: true }).fill('Pick the movie'); await p.getByLabel('Coins it costs').fill('3'); await p.locator('.modal .btn.primary').click()
check('not enough coins yet', await p.locator('[data-kid=k1] .goal button').isDisabled() && /3 to go/.test(await p.locator('[data-kid=k1] .goal').innerText()))
await go('#today')
check('chores show on Today, with an unfinished errand carried over', await p.locator('.chores .chore').count() === 3 && /From Tuesday/.test(await p.locator('.chores').innerText()), await p.locator('.chores').innerText())
await p.locator('.chore .check').first().click()
await p.locator('.blk .check').first().click(); await p.waitForTimeout(150); await shot('today')
check('Today does not scroll sideways', await wide() <= 0, await wide())
check('Paige free test card on Today', /Free placement tests from Paige/.test(await p.locator('.nr-ad').innerText()) && /^https:\/\/paigelearning\.app\/placement\?/.test(await p.locator('.nr-ad a').getAttribute('href')))
await go('#rewards')
check('a lesson is 2 coins and a chore is 1', await coins('k1') === 3, await coins('k1'))
await shot('rewards'); check('Rewards does not scroll sideways', await wide() <= 0)
await p.locator('[data-kid=k1] .goal button').click(); await p.waitForTimeout(150)
check('using a reward spends the coins', await coins('k1') === 0 && (await st()).spends.length === 1)
await p.locator('.toast button').click(); await p.waitForTimeout(150)
check('Undo gives them back', await coins('k1') === 3 && (await st()).spends.length === 0)
await p.getByLabel('Coins for each finished lesson').selectOption('10')
check('changing the lesson value does not change past coins', await coins('k1') === 3)
await p.locator('[data-kid=k1] .chore .check').first().click(); await p.waitForTimeout(100)
check('unchecking a chore takes its coin back', await coins('k1') === 2)
check('Bug has none of these coins', await coins('k2') === 0)

await go('#more')
await p.locator('.rec-list li', { hasText: 'Saxon Math' }).locator('button').click(); await p.getByLabel('Last one').fill('12'); await p.locator('.modal .btn.primary').click(); await p.waitForTimeout(200)
// 12 lessons, 1 done Tuesday and 1 done Wednesday, 10 left: Dec 31, Jan 1, then Jan 4 to 8 and 11 to 13
let f = await p.locator('.finish').innerText()
check('finish date is right', /2 of 12, finishes Jan 13, 2027/.test(f), f)
await p.locator('.rec-list li', { hasText: 'Saxon Math' }).locator('button').click(); await p.getByLabel('Last one').fill('200'); await p.locator('.modal .btn.primary').click(); await p.waitForTimeout(200)
f = await p.locator('.finish').innerText()
check('a pace that is too slow says so', /after your last day/.test(f), f)
await shot('more')
await p.locator('.tests-link').click(); await p.waitForTimeout(300); await shot('tests')
const href = await p.locator('.paige-hero a').getAttribute('href')
check('the free test link is right and carries nothing about the family', new URL(href).pathname === '/placement' && [...new URL(href).searchParams.keys()].every((k) => k.startsWith('utm_')), href)
await p.locator('.place-row', { hasText: 'Math' }).first().locator('select').selectOption('4')
check('a placement result is saved on the child', (await st()).kids[0].placement.Math === '4')
check('Free tests does not scroll sideways', await wide() <= 0)
check('the menu keeps 7 tabs', await p.locator('.nav a').count() === 7)
// remove a child takes their chores and coins too
await go('#more'); await p.locator('.rec-list li', { hasText: 'Bug' }).locator('button').first().click(); await p.locator('.modal .btn.danger').click(); await p.waitForTimeout(150)
check('removing a child removes their chores', (await st()).chores.every((c) => c.kidId === 'k1'))
check('no page errors', errs.length === 0, errs.join(' | '))
console.log(`rewards and tests (${W}): ${pass} passed, ${fail} failed`)
await browser.close()
process.exit(fail ? 1 : 0)
