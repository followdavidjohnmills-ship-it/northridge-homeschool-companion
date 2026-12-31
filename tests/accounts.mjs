// Family accounts, sync, kids' devices, resets, offline and security, on the real server code.
// Run: npm run build:app, then in server/: npx wrangler dev --port 8790 --var ADMIN_KEY:test-admin-key-123456
//   --var RESEND_API_KEY:x --var EMAIL_FROM:app@example.com --var RESEND_BASE:http://127.0.0.1:8795/
import http from 'node:http'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
const require = createRequire('/home/claude/tools/node_modules/')
const { chromium } = require('playwright-core')
const APP = process.env.APP || 'http://localhost:8790', KEY = 'test-admin-key-123456'
let pass = 0, fail = 0
const check = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n) } else { fail++; console.log('FAIL', n, (typeof x === 'string' ? x : JSON.stringify(x))?.slice(0, 300)) } }
const mail = []
const box = http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { mail.push(JSON.parse(b)); r.end('{}') }) }).listen(8795, '127.0.0.1')
const stamp = Date.now().toString(36), EMAIL = `mom-${stamp}@example.com`, PW = 'purple kettle river 9'
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const errs = []
async function device(w = 1200, h = 850) { const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, timezoneId: 'America/New_York' }); const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => /Content Security|Refused to/.test(m.text()) && errs.push(m.text())); await p.goto(APP); return p }
const st = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('nhc.v1')))
const until = async (fn, ms = 9000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 120)) } }
const saved = (p) => until(() => p.evaluate(async () => { const m = JSON.parse(localStorage.getItem('nhc.sync') || 'null'), s = JSON.parse(localStorage.getItem('nhc.shadow') || '{}'), d = JSON.parse(localStorage.getItem('nhc.v1')); return m && !m.out && d.items.every((i) => s[`items/${i.id}`] === JSON.stringify(i)) && Object.keys(s).filter((k) => k.startsWith('items/')).length === d.items.length }))
const btn = (p, t) => p.locator('button', { hasText: t }).first()
const post = (path, body, headers = {}) => fetch(`${APP}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
const hash = (t) => createHash('sha256').update(t).digest('hex')

// ---------- sign up ----------
const a = await device()
await a.waitForSelector('.welcome-card')
check('first screen offers an account, a sign in, a child device and no account', (await a.locator('.welcome-card').innerText()).match(/Make a family account|Sign in|child's device|without an account/g)?.length === 4)
check('no Northridge anywhere on it', !/northridge/i.test(await a.content()))
await btn(a, 'Make a family account').click()
await a.getByLabel('Your email').fill(EMAIL); await a.locator('#pw-Password').fill('short'); await a.locator('form .btn.primary').click()
check('a short password is refused', /at least 10/i.test(await a.locator('.form-err').innerText()))
await a.locator('#pw-Password').fill(PW); await a.locator('form .btn.primary').click()
check('a grown up has to confirm', /parent or guardian/.test(await a.locator('.form-err').innerText()))
await a.locator('.switch-row input').check()
let sentPw = null; a.on('request', (r) => { if (/api\/signup/.test(r.url())) sentPw = r.postData() })
await a.locator('form .btn.primary').click(); await a.waitForSelector('.recovery')
const recovery = await a.locator('.big-code').innerText()
check('a recovery code is shown once', /^([A-Z2-9]{4} ){4}[A-Z2-9]{4}$/.test(recovery), recovery)
check('the password itself is never sent', sentPw && !sentPw.includes('kettle') && /"pw":"[0-9a-f]{64}"/.test(sentPw), sentPw)
await a.locator('.recovery .switch-row input').check(); await btn(a, 'Continue').click()
// set up a family
await a.waitForSelector('.setup'); check('no sample family button once signed in', await btn(a, 'sample family').count() === 0)
await btn(a, 'Next').click(); await a.getByLabel('Nickname').fill('Rocket'); await btn(a, 'Add another child').click(); await a.getByLabel('Nickname').nth(1).fill('Bean'); await btn(a, 'Next').click(); await btn(a, 'Build my week').click()
await a.waitForSelector('.bcols')
check('the whole year goes up to the account', await saved(a), (await st(a)).items.length)
const n0 = (await st(a)).items.length

// ---------- second parent device ----------
const b = await device(390, 844)
await b.waitForSelector('.welcome-card'); await btn(b, 'Sign in').click()
await b.getByLabel('Your email').fill(EMAIL.toUpperCase()); await b.locator('#pw-Password').fill('wrong password here'); await b.locator('form .btn.primary').click(); await b.waitForSelector('.form-err')
check('a wrong password says so', /do not match/.test(await b.locator('.form-err').innerText()))
await b.locator('#pw-Password').fill(PW); await b.locator('form .btn.primary').click(); await b.waitForSelector('.bcols')
check('the phone gets the same family', JSON.stringify((await st(b)).kids) === JSON.stringify((await st(a)).kids) && (await st(b)).items.length === n0)
// use a day with lessons, whatever today is
const openLesson = async (p) => { const s = await st(p); return s.items.filter((i) => !i.done).sort((x, y) => (x.date < y.date ? -1 : 1))[0] }
const first = await openLesson(a)
const tick = (p, id) => p.evaluate((x) => { /* same path as the checkbox */ const el = document.querySelector(`[data-card="${x}"] .check`); if (el) el.click(); return !!el }, id)
const goDay = async (p, date) => { for (let i = 0; i < 5 && !(await p.locator(`[data-card="${first.id}"]`).count()); i++) { await p.goto(`${APP}/#today`); const t = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }); if (date !== t) { const cells = p.locator('.strip button'); const lab = new Date(`${date}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); if (await p.locator(`.strip button[aria-label="${lab}"]`).count()) await p.locator(`.strip button[aria-label="${lab}"]`).click(); else await cells.last().click() } await p.waitForTimeout(150) } }
await goDay(a, first.date); await goDay(b, first.date)
const t0 = Date.now(); await tick(b, first.id)
check('checking a lesson on the phone shows on the laptop by itself', await until(async () => (await st(a)).items.find((i) => i.id === first.id)?.done), '')
console.log('     took', Date.now() - t0, 'ms')
// both change different things at the same moment
await a.goto(`${APP}/#family`); await b.goto(`${APP}/#family`)
await Promise.all([(async () => { await a.getByLabel('New note').fill('From the laptop'); await btn(a, 'Pin it').click() })(), (async () => { await b.getByLabel('Add to the list').fill('Milk, eggs'); await btn(b, 'Add').click() })()])
check('changes made at the same time both survive', await until(async () => { const [x, y] = [await st(a), await st(b)]; return x.notes.length === 1 && y.notes.length === 1 && x.grocery.length === 2 && y.grocery.length === 2 }))
// offline
await b.context().setOffline(true)
await b.getByLabel('Add to the list').fill('Bread'); await btn(b, 'Add').click(); await b.waitForTimeout(1200)
await a.getByLabel('Add to the list').fill('Glue'); await btn(a, 'Add').click(); await a.waitForTimeout(500)
check('offline changes wait on the device', (await st(b)).grocery.length === 3 && (await st(a)).grocery.length === 3)
await b.reload().catch(() => {}); check('the app opens with no internet', await b.locator('.family-page').count() === 1 || await until(() => b.locator('.family-page').count()))
await b.context().setOffline(false)
check('and catch up on both sides later', await until(async () => { const f = async (p) => (await st(p)).grocery.map((g) => g.t).sort().join(); return (await f(a)) === 'Bread,Glue,Milk,eggs' && (await f(b)) === 'Bread,Glue,Milk,eggs' }, 25000), [(await st(a)).grocery.map((g) => g.t), (await st(b)).grocery.map((g) => g.t)])
// undo does not wipe the other person's work
await a.locator('.note .icon-btn').click(); await b.getByLabel('Add to the list').fill('Paint'); await btn(b, 'Add').click()
await until(async () => (await st(a)).grocery.length === 5); await a.locator('.toast button').click()
check('Undo keeps what someone else just added', await until(async () => { const s = await st(a); return s.notes.length === 1 && s.grocery.length === 5 }))

// ---------- a child's device ----------
await a.goto(`${APP}/#more`); await a.locator('.switch-row', { hasText: 'I say OK' }).locator('input').check()
await a.goto(`${APP}/#rewards`); await btn(a, 'Add a chore').click(); await a.getByLabel('Chore, routine or errand').fill('Feed the dog'); await a.locator('.modal .btn.primary').click()
await a.goto(`${APP}/#more`); await btn(a, "Add a child's device").click(); await btn(a, 'Get a code').click(); await a.waitForSelector('.modal .big-code')
const code = await a.locator('.modal .big-code').innerText()
const c = await device(820, 1100); await c.waitForSelector('.welcome-card'); await btn(c, "Set up a child's device").click(); await c.getByLabel('Code').fill(code.toLowerCase()); await btn(c, 'Connect').click(); await c.waitForSelector('.bcols')
check("the child's tablet opens in kids mode for that child", await c.locator('.kid-bar').count() === 1 && (await c.locator('.bcard header b').allInnerTexts()).every((x) => x === 'Rocket') && await c.locator('.nav a').count() === 4)
await c.goto(`${APP}/#more`); await c.waitForTimeout(250); check('settings are out of reach', await c.locator('.page.more').count() === 0 && await c.locator('.bcols').count() === 1)
const choreId = (await st(c)).chores[0].id
await c.locator(`[data-card="chore:${choreId}"] .check`).click()
check('the child sees it is waiting', /Waiting for an OK/.test(await c.locator(`[data-card="chore:${choreId}"]`).innerText()))
await a.keyboard.press('Escape'); await a.goto(`${APP}/#today`)
check('the parent is asked for an OK', await until(() => a.locator('.ok-bar').count()))
const coin = async () => Number((await a.locator('.kidring', { hasText: 'Rocket' }).locator('.coins').innerText()).match(/\d+/)[0]); const before = await coin()
await a.locator('.ok-bar').click(); await btn(a, 'OK to all').click(); await a.waitForTimeout(200)
check('coins count only after the OK', await coin() === before + 1, [before, await coin()])
// the server itself refuses a child's device that tries to change the plan
const sneaky = await c.evaluate(async () => { const m = JSON.parse(localStorage.getItem('nhc.sync')); const s = JSON.parse(localStorage.getItem('nhc.v1')); const r = await fetch('./api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ since: m.rev, changes: [['rewards/x', '{"id":"x","title":"Free candy","cost":0}'], [`chores/${s.chores[0].id}`, null], ['f/pin', '"none"']] }) }); return { status: r.status, body: await r.json(), dev: (await fetch('./api/devices', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status } })
await a.waitForTimeout(500); const sa = await st(a)
check('the server refuses plan changes from a child device', sneaky.body.force?.length === 3 && !sa.rewards.length && sa.chores.length === 1 && sneaky.dev === 403, sneaky)
check('a code works only once', (await post('join', { code })).status === 401)
// handing over the parent's own device
await a.goto(`${APP}/#more`); await a.locator('.who-row .btn', { hasText: 'Bean' }).click(); await a.getByLabel('New PIN').fill('4826'); await btn(a, 'Save PIN').click(); await a.locator('.who-row .btn', { hasText: 'Bean' }).click(); await a.waitForSelector('.kid-bar')
await a.locator('.leave-kids').click(); await a.getByLabel('PIN').fill('1111'); await a.locator('.modal .btn.primary').click(); await a.waitForTimeout(200); check('a wrong PIN stays in kids mode', await a.locator('.kid-bar').count() === 1)
await a.getByLabel('PIN').fill('4826'); await a.locator('.modal .btn.primary').click(); await a.waitForTimeout(250); check('the right PIN brings the app back', await a.locator('.kid-bar').count() === 0)

// ---------- breaking in ----------
check('no session, no data', (await post('sync', { since: 0, changes: [] })).status === 401)
const cookies = (await b.context().cookies()).find((x) => x.name === 'hc_session')
check('the session cookie is locked down', cookies?.httpOnly && cookies?.secure && cookies?.sameSite === 'Lax')
check('another website cannot call the server', (await post('sync', { since: 0 }, { origin: 'https://evil.example', cookie: `hc_session=${cookies.value}` })).status === 403)
const [fam, id, secret] = cookies.value.split('.')
check('a changed session is refused', (await post('sync', { since: 0 }, { cookie: `hc_session=${fam}.${id}.${'0'.repeat(secret.length)}` })).status === 401)
const other = await post('signup', { email: `dad-${stamp}@example.com`, pw: hash('x'), adult: true }); const oc = other.headers.get('set-cookie').split(';')[0]
const os = await (await post('sync', { since: 0, changes: [] }, { cookie: oc })).json(); check('one family cannot see another', os.changes.length === 0)
check('mixing one family with another session is refused', (await post('sync', { since: 0 }, { cookie: `hc_session=${fam}.${oc.split('=')[1].split('.').slice(1).join('.')}` })).status === 401)
check('the same email cannot sign up twice', (await post('signup', { email: EMAIL, pw: hash('y'), adult: true })).status === 409)
check('junk is turned away', (await post('sync', { since: 0, changes: [['a', 5]] }, { cookie: oc })).status === 400 && (await post('sync', { since: 0, changes: Array(1001).fill(['a', '1']) }, { cookie: oc })).status === 413)
let last = 0; for (let i = 0; i < 9; i++) last = (await post('login', { email: `dad-${stamp}@example.com`, pw: hash(`bad${i}`) })).status
check('guessing passwords gets locked out', last === 429, last)
check('even the right password waits after that', (await post('login', { email: `dad-${stamp}@example.com`, pw: hash('x') })).status === 429)
const page = await fetch(APP); check('security headers are on', /frame-ancestors 'none'/.test(page.headers.get('content-security-policy') || '') && page.headers.get('x-content-type-options') === 'nosniff', page.headers.get('content-security-policy'))
check('privacy and terms open with a contact', /help@example\.com/.test(await (await fetch(`${APP}/privacy.html`)).text()) && (await fetch(`${APP}/terms`)).ok)

// ---------- forgot password ----------
await b.goto(`${APP}/#more`); await b.locator('.account-card .btn', { hasText: 'Sign out' }).last().click(); await b.locator('.modal .btn.primary, .modal .btn.danger').click(); await b.waitForSelector('.welcome-card')
check('signing out clears the device', (await st(b)).kids.length === 0)
await btn(b, 'Sign in').click(); await btn(b, 'Forgot password').click(); await b.getByLabel('Your email').fill(EMAIL); await btn(b, 'Email me a link').click()
await until(() => mail.length); const link = mail[0]?.text.match(/https?:\S+/)?.[0]
check('a reset link is emailed to the owner', mail[0]?.to[0] === EMAIL && /#reset=/.test(link || ''))
const m0 = mail.length; const nobody = await post('forgot', { email: 'nobody@example.com' }); await b.waitForTimeout(400); check('it does not say whether an email has an account', nobody.status === 200 && mail.length === m0)
await b.goto('about:blank'); await b.goto(link); const PW2 = 'yellow bicycle window 7'
await b.waitForSelector('.welcome-card form'); check('the token leaves the address bar', !/reset/.test(b.url()))
await b.locator('[id="pw-New password"]').fill(PW2); await b.locator('form .btn.primary').click(); await b.waitForSelector('.recovery'); const rec2 = await b.locator('.big-code').innerText()
await b.locator('.recovery .switch-row input').check(); await btn(b, 'Continue').click(); await b.waitForSelector('.bcols')
check('the new password opens the same family', (await st(b)).kids.length === 2 && (await st(b)).items.length === n0)
check('every other device is signed out', await until(() => a.locator('.sample-bar', { hasText: 'signed out' }).count()) && await until(() => c.evaluate(() => JSON.parse(localStorage.getItem('nhc.sync'))?.out)))
check('the link cannot be used again', (await post('reset', { email: EMAIL, token: link.match(/t=([0-9a-f]+)/)[1], pw: hash('z') })).status === 401)
check('the old recovery code stopped working', (await post('reset', { email: EMAIL, code: recovery, pw: hash('z') })).status === 401)
// signed out laptop keeps working and merges back
await a.goto(`${APP}/#family`); await a.getByLabel('Add to the list').fill('Stamps'); await btn(a, 'Add').click(); await a.goto(`${APP}/#more`); await a.locator('.account-card .btn.primary').click(); await a.locator('.modal #pw-Password').fill(PW2); await a.locator('.modal form .btn.primary').click()
check('signing back in keeps what was done meanwhile', await until(async () => (await st(b)).grocery.some((g) => g.t === 'Stamps')))
// recovery code path
await b.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => {}); const d = await device(390, 844); await d.waitForSelector('.welcome-card'); await btn(d, 'Sign in').click(); await btn(d, 'Forgot password').click(); await btn(d, 'Use my recovery code').click(); await d.getByLabel('Your email').fill(EMAIL); await d.getByLabel('Recovery code').fill(rec2.toLowerCase().replace(/ /g, '-')); await d.locator('[id="pw-New password"]').fill(PW); await d.locator('form .btn.primary').click()
check('the recovery code works without email', await until(() => d.locator('.recovery').count()))
await d.locator('.recovery .switch-row input').check(); await btn(d, 'Continue').click(); await d.waitForSelector('.bcols')

// ---------- staff ----------
const s = await device(); await s.goto(`${APP}/#staff`); await s.waitForSelector('.staff'); await s.getByLabel('Staff key').fill('nope nope nope nope'); await btn(s, 'Open').click(); await s.waitForSelector('.form-err'); check('staff page needs the key', true)
await s.getByLabel('Staff key').fill(KEY); await btn(s, 'Open').click(); await s.waitForSelector('.staff-nums'); await btn(s, 'Accounts').click(); await s.getByLabel('Find an email').fill(EMAIL); await s.locator('.staff-list .link-btn', { hasText: EMAIL }).click()
await btn(s, 'Make a password reset link').click(); await s.waitForSelector('.copy-link'); check('staff can make a reset link', /#reset=/.test(await s.locator('.copy-link').innerText()))
await s.locator('.modal header .icon-btn').click(); await s.locator('.staff-list .link-btn', { hasText: EMAIL }).click(); await btn(s, 'Turn the account off').click(); await s.waitForTimeout(400)
check('turning an account off closes it', (await d.evaluate(async () => (await fetch('./api/me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status)) === 401)
await s.locator('.staff-list .link-btn', { hasText: EMAIL }).click(); await btn(s, 'Turn the account back on').click(); await s.waitForTimeout(400)
check('staff calls need the key every time', (await post('admin/list', {})).status === 401)

// ---------- delete ----------
await d.goto('about:blank'); await d.goto(`${APP}/#more`); await d.waitForSelector('.page.more, .welcome-card'); if (await d.locator('.account-card .btn.primary').count()) { await d.locator('.account-card .btn.primary').click(); await d.locator('.modal #pw-Password').fill(PW); await d.locator('.modal form .btn.primary').click(); await d.waitForTimeout(1500) }
await d.locator('.account-card .btn.danger').click(); await d.locator('[id="pw-Your password"]').fill(PW); await btn(d, 'Delete everything').click(); await d.waitForSelector('.welcome-card')
check('deleting removes the account', (await st(d)).kids.length === 0)
const again = await post('signup', { email: EMAIL, pw: hash('new'), adult: true }); const ac = again.headers.get('set-cookie')?.split(';')[0]
check('and everything in it is really gone', again.status === 200 && (await (await post('sync', { since: 0, changes: [] }, { cookie: ac })).json()).changes.length === 0)
check('no page or security policy errors', errs.length === 0, errs.slice(0, 3).join(' | '))
console.log(`accounts: ${pass} passed, ${fail} failed`)
await browser.close(); box.close(); process.exit(fail ? 1 : 0)
