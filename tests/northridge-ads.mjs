// Northridge suggestions (Dec 15): one quiet card on Today, Make a Lesson and Portfolio, with
// tagged links, a way to hide them, and none anywhere else.
// Run: npm run build, serve dist on 4174, then node tests/northridge-ads.mjs
import { createRequire } from 'node:module'
const require = createRequire('/home/claude/tools/node_modules/')
const { chromium } = require('playwright-core')
const APP = process.argv[2] || 'http://127.0.0.1:4174/'
const W = Number(process.env.W || 1366), H = Number(process.env.H || 860)
let pass = 0, fail = 0
const check = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n) } else { fail++; console.log('FAIL', n, String(x).slice(0, 300)) } }
const T = '2026-12-15'
const state = { v: 1, setupDone: true, family: { rhythm: 'structured', schoolDays: [1, 2, 3, 4, 5], yearStart: '2026-08-10', yearEnd: '2027-05-28', goalDays: 180, holidays: [], autoAttend: true, lifeMode: 'shift', showLinks: true, state: 'FL' },
  kids: [{ id: 'k1', nick: 'Scout', avatar: 'g1', grade: '3' }], subjects: [{ id: 'm1', kidId: 'k1', name: 'Math', color: '#2447c6', mode: 'fixed', days: [1, 2, 3, 4, 5], plan: { type: 'numbered', start: 1, label: 'Lesson' } }],
  items: [{ id: 'i1', kidId: 'k1', subjectId: 'm1', n: 0, date: T, done: false }], loop: {}, loopLog: [], attendance: {}, books: [], trips: [], samples: [], lessons: [], results: [] }
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: W < 800, isMobile: W < 800, timezoneId: 'America/New_York' })
const p = await ctx.newPage(); p.setDefaultTimeout(6000)
const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.clock.setFixedTime(new Date('2026-12-15T10:00:00-05:00'))
await p.addInitScript((s) => { if (!localStorage.getItem('nhc.v1')) localStorage.setItem('nhc.v1', JSON.stringify(s)) }, state)
const go = async (hash) => { await p.goto(APP + hash); await p.waitForTimeout(500) }
const ad = async () => { const a = p.locator('.nr-ad'); const n = await a.count(); if (!n) return { n }; const l = a.locator('a'); return { n, kind: await a.getAttribute('data-ad'), href: await l.getAttribute('href'), target: await l.getAttribute('target'), rel: await l.getAttribute('rel'), text: await a.innerText() } }

await go('#today'); let a = await ad()
check('Today: one card, Paige on an odd day', a.n === 1 && a.kind === 'paige', JSON.stringify(a))
const u = new URL(a.href)
check('the link is tagged with where it was tapped and nothing else', u.origin === 'https://paigelearning.app' && u.searchParams.get('utm_source') === 'homeschool-companion' && u.searchParams.get('utm_campaign') === 'today' && [...u.searchParams.keys()].length === 3, a.href)
check('it opens in a new tab safely', a.target === '_blank' && /noopener/.test(a.rel))
check('it says it is from Northridge', /From Northridge/.test(a.text))
await p.locator('.nr-ad').screenshot({ path: `/tmp/nhc-shots/ad-today-${W}.jpg`, type: 'jpeg', quality: 85 })
await go('#lessons'); a = await ad()
check('Make a Lesson: Paige', a.n === 1 && a.kind === 'paige' && /utm_campaign=make-a-lesson/.test(a.href), JSON.stringify(a))
await go('#portfolio'); a = await ad()
check('Portfolio attendance: year-end testing', a.n === 1 && a.kind === 'testing' && /^https:\/\/northridgelearningshop\.com\/\?/.test(a.href) && /utm_campaign=portfolio/.test(a.href), JSON.stringify(a))
await p.locator('.nr-ad').screenshot({ path: `/tmp/nhc-shots/ad-portfolio-${W}.jpg`, type: 'jpeg', quality: 85 })
await p.locator('.seg.tabs button', { hasText: 'Work samples' }).click(); await p.waitForTimeout(200)
check('not on the other Portfolio tabs', await p.locator('.nr-ad').count() === 0)
for (const h of ['#week', '#print']) { await go(h); check(`none on ${h.slice(1)}`, await p.locator('.nr-ad').count() === 0) }
// hide
await go('#today'); await p.locator('.nr-ad-x').click(); await p.waitForTimeout(200)
check('Hide takes them away and says how to bring them back', await p.locator('.nr-ad').count() === 0 && /Turn them back on in More/.test(await p.locator('.toast').innerText()))
await go('#lessons'); const l1 = await p.locator('.nr-ad').count(); await go('#portfolio'); const l2 = await p.locator('.nr-ad').count()
check('hidden everywhere', l1 === 0 && l2 === 0)
await go('#more'); await p.locator('.switch-row', { hasText: 'Show Northridge links and suggestions' }).locator('input').check(); await p.waitForTimeout(200)
await go('#today'); check('the switch in More brings them back', await p.locator('.nr-ad').count() === 1)
check('no page errors', errs.length === 0, errs.join(' | '))
console.log(`northridge ads (${W}): ${pass} passed, ${fail} failed`)
await browser.close()
