// Family accounts and sync for Homeschool Companion.
//
// Account   one per email: password check, recovery code, reset link, lockout
// Family    one per family: every record of the plan, signed in devices, live updates
// Registry  one list of accounts for the staff page: email and dates only, never family data
// Slot      short lived things: rate limits and device join codes
//
// Passwords: the browser stretches the password (PBKDF2, 600,000 rounds) before sending it, and the
// server stores only a salted hash of that. The password itself never reaches the server.
import { DurableObject } from 'cloudflare:workers'

const enc = new TextEncoder()
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)))
const rand = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)))
const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 }
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0, O, 1, I or L
function letters(n) { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += ALPHA[b % 31]; return s }
const tidy = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const group = (c) => c.match(/.{1,4}/g).join(' ')
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR

export class Slot extends DurableObject {
  // True while under the limit for this window.
  async hit(limit, ms) {
    const now = Date.now()
    let w = await this.ctx.storage.get('w')
    if (!w || now > w.end) { w = { n: 0, end: now + ms }; await this.ctx.storage.setAlarm(w.end + 1000) }
    if (w.n >= limit) return false
    w.n++
    await this.ctx.storage.put('w', w)
    return true
  }
  async set(value, ms) { await this.ctx.storage.put('v', { value, end: Date.now() + ms }); await this.ctx.storage.setAlarm(Date.now() + ms) }
  async take() { const v = await this.ctx.storage.get('v'); await this.ctx.storage.deleteAll(); return v && v.end > Date.now() ? v.value : null }
  async alarm() { await this.ctx.storage.deleteAll() }
}

export class Account extends DurableObject {
  get() { return this.ctx.storage.get('a') }
  put(a) { return this.ctx.storage.put('a', a) }
  async create(email, pw) {
    if (await this.get()) return null
    const salt = rand(16), code = letters(20)
    const a = { email, salt, hash: await sha(salt + pw), recovery: await sha(code), family: crypto.randomUUID(), created: Date.now(), fails: 0, until: 0, disabled: false }
    await this.put(a)
    return { family: a.family, recovery: group(code) }
  }
  // Wrong tries slow down: after 8 in a row the account waits 15 minutes.
  async check(pw) {
    const a = await this.get()
    if (!a) return { ok: false }
    if (a.until > Date.now()) return { ok: false, wait: true }
    if (!same(await sha(a.salt + pw), a.hash)) { a.fails++; if (a.fails >= 8) { a.fails = 0; a.until = Date.now() + 15 * MIN } await this.put(a); return { ok: false, wait: a.until > Date.now() } }
    if (a.fails) { a.fails = 0; await this.put(a) }
    return a.disabled ? { ok: false, disabled: true } : { ok: true, family: a.family }
  }
  async setPassword(a, pw) { a.salt = rand(16); a.hash = await sha(a.salt + pw); a.fails = 0; a.until = 0; delete a.reset; await this.put(a) }
  async change(pw) { const a = await this.get(); await this.setPassword(a, pw); return a.family }
  async newRecovery() { const a = await this.get(); const code = letters(20); a.recovery = await sha(code); await this.put(a); return group(code) }
  async startReset(ms = HOUR) { const a = await this.get(); if (!a || a.disabled) return null; const token = rand(24); a.reset = { hash: await sha(token), end: Date.now() + ms }; await this.put(a); return token }
  // A reset needs the emailed link or the recovery code. Either way a new recovery code is made.
  async finishReset({ token, code, pw }) {
    const a = await this.get()
    if (!a || a.disabled) return null
    if (a.until > Date.now()) return { wait: true }
    const byLink = token && a.reset && a.reset.end > Date.now() && same(await sha(token), a.reset.hash)
    const byCode = !byLink && code && same(await sha(tidy(code)), a.recovery)
    if (!byLink && !byCode) { a.fails++; if (a.fails >= 8) { a.fails = 0; a.until = Date.now() + 15 * MIN } await this.put(a); return null }
    await this.setPassword(a, pw)
    return { family: a.family, recovery: await this.newRecovery() }
  }
  async setDisabled(on) { const a = await this.get(); if (!a) return null; a.disabled = on; await this.put(a); return a.family }
  async remove() { const a = await this.get(); await this.ctx.storage.deleteAll(); return a?.family || null }
}

// What a child's device may change: checking things off. Everything else is the parent's.
const KID_KEYS = /^(items|choreLog|readLog|timers|attendance|loopLog|loop|results|shelf|books|pending)\//
const MAX_ROWS = 60000, MAX_VALUE = 200000, MAX_BATCH = 1000, PAGE = 2000
export class Family extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.setup()
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }
  setup() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS recs (k TEXT PRIMARY KEY, v TEXT, rev INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS recs_rev ON recs (rev); CREATE TABLE IF NOT EXISTS sess (id TEXT PRIMARY KEY, hash TEXT, role TEXT, name TEXT, kid TEXT, created INTEGER, seen INTEGER); CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)')
  }
  meta(k) { return this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray()[0]?.v ?? null }
  setMeta(k, v) { this.sql.exec('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, String(v)) }
  async start(email) { this.setMeta('email', email); if (!this.meta('rev')) this.setMeta('rev', 0) }
  async signIn({ role = 'parent', name = 'Device', kid = null }) {
    const id = rand(8), secret = rand(32)
    this.sql.exec('INSERT INTO sess (id, hash, role, name, kid, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?)', id, await sha(secret), role, String(name).slice(0, 60), kid, Date.now(), Date.now())
    this.sql.exec('DELETE FROM sess WHERE id NOT IN (SELECT id FROM sess ORDER BY seen DESC LIMIT 30)')
    return `${id}.${secret}`
  }
  async who(id, secret) {
    if (!this.meta('email') || this.meta('disabled') === '1') return null
    const s = this.sql.exec('SELECT * FROM sess WHERE id = ?', id).toArray()[0]
    if (!s || !same(await sha(secret), s.hash) || s.seen < Date.now() - 180 * DAY) return null
    const fresh = Date.now() - s.seen > HOUR
    if (fresh) this.sql.exec('UPDATE sess SET seen = ? WHERE id = ?', Date.now(), id)
    return { id, role: s.role, kid: s.kid, name: s.name, email: this.meta('email'), touch: fresh }
  }
  async devices() { return this.sql.exec('SELECT id, role, name, kid, created, seen FROM sess ORDER BY seen DESC').toArray() }
  async signOut(id, others = false) {
    const ids = others ? this.sql.exec('SELECT id FROM sess WHERE id <> ?', id).toArray().map((r) => r.id) : [id]
    ids.forEach((x) => { this.sql.exec('DELETE FROM sess WHERE id = ?', x); this.ctx.getWebSockets(x).forEach((w) => { try { w.close(4001, 'signed out') } catch { /* gone */ } }) })
  }
  async signOutAll() { await this.signOut('', true) }
  async setDisabled(on) { this.setMeta('disabled', on ? 1 : 0); if (on) this.ctx.getWebSockets().forEach((w) => { try { w.close(4001, 'signed out') } catch { /* gone */ } }) }
  // Takes this device's changes, gives back everything newer than what it has. Last change to a record wins.
  async sync(sess, since, changes) {
    let rev = Number(this.meta('rev') || 0)
    const force = []
    if (changes.length) {
      const rows = this.sql.exec('SELECT COUNT(*) AS n FROM recs').one().n
      if (rows + changes.length > MAX_ROWS) return { error: 'full' }
      this.ctx.storage.transactionSync(() => {
        for (const [k, v] of changes) {
          if (sess.role !== 'parent' && !KID_KEYS.test(k)) { force.push([k, this.sql.exec('SELECT v FROM recs WHERE k = ?', k).toArray()[0]?.v ?? null]); continue }
          this.sql.exec('INSERT INTO recs (k, v, rev) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, rev = excluded.rev', k, v, ++rev)
        }
        this.setMeta('rev', rev)
      })
      if (force.length < changes.length) this.ctx.getWebSockets().forEach((w) => { if (this.ctx.getTags(w)[0] !== sess.id) try { w.send('new') } catch { /* gone */ } })
    }
    const list = this.sql.exec('SELECT k, v, rev FROM recs WHERE rev > ? ORDER BY rev LIMIT ?', since, PAGE).toArray()
    return { rev: list.length ? list[list.length - 1].rev : Math.max(since, rev), more: list.length === PAGE, changes: list.map((r) => [r.k, r.v]), force }
  }
  async fetch(req) {
    const id = new URL(req.url).searchParams.get('id')
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1], [id])
    return new Response(null, { status: 101, webSocket: pair[0] })
  }
  webSocketMessage() { /* the app only listens */ }
  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code) } catch { /* already closed */ } }
  async wipe() { await this.signOutAll(); await this.ctx.storage.deleteAll(); this.setup() }
}

export class Registry extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS acc (email TEXT PRIMARY KEY, created INTEGER, seen INTEGER, disabled INTEGER DEFAULT 0)') }
  async add(email) { this.sql.exec('INSERT OR IGNORE INTO acc (email, created, seen) VALUES (?, ?, ?)', email, Date.now(), Date.now()) }
  async seen(email) { this.sql.exec('UPDATE acc SET seen = ? WHERE email = ?', Date.now(), email) }
  async flag(email, on) { this.sql.exec('UPDATE acc SET disabled = ? WHERE email = ?', on ? 1 : 0, email) }
  async drop(email) { this.sql.exec('DELETE FROM acc WHERE email = ?', email) }
  async stats() {
    const n = (w, ...a) => this.sql.exec(`SELECT COUNT(*) AS n FROM acc ${w}`, ...a).one().n, t = Date.now()
    return { total: n(''), week: n('WHERE seen > ?', t - 7 * DAY), newWeek: n('WHERE created > ?', t - 7 * DAY), today: n('WHERE seen > ?', t - DAY), disabled: n('WHERE disabled = 1') }
  }
  async list(q, page) {
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`).slice(0, 40)}%`
    return this.sql.exec("SELECT * FROM acc WHERE email LIKE ? ESCAPE '\\' ORDER BY created DESC LIMIT 11 OFFSET ?", like, page * 10).toArray()
  }
}

// ---------- the API ----------
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })
const bad = (message, status = 400) => json({ error: message }, status)
const cookie = (v, age) => `hc_session=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`
const cleanEmail = (e) => { const x = String(e || '').trim().toLowerCase(); return x.length <= 200 && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(x) ? x : null }
const cleanPw = (p) => (typeof p === 'string' && /^[0-9a-f]{64}$/.test(p) ? p : null)

async function sendEmail(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false
  const r = await fetch(env.RESEND_BASE || 'https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }) })
  if (!r.ok) console.error('email failed', r.status)
  return r.ok
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    try { return await api(req, env, ctx, url) } catch (e) { console.error('api', url.pathname, e?.message); return bad('Something went wrong. Please try again', 500) }
  },
}

async function api(req, env, ctx, url) {
  const path = url.pathname.slice(5)
  const ip = req.headers.get('cf-connecting-ip') || 'local'
  const slow = async (what, limit, ms) => !(await env.SLOT.getByName(`${what}:${ip}`).hit(limit, ms))
  const acct = (email) => env.ACCOUNT.getByName(email)
  const reg = env.REGISTRY.getByName('all')
  const TOO_MANY = 'Too many tries. Please wait a few minutes'

  if (path === 'health') return json({ ok: true, email: !!(env.RESEND_API_KEY && env.EMAIL_FROM) })

  // Only our own pages may call this.
  const origin = req.headers.get('origin')
  if (origin && origin !== url.origin) return bad('Not allowed', 403)

  // who is this
  const raw = (req.headers.get('cookie') || '').match(/(?:^|;\s*)hc_session=([\w-]+)\.([0-9a-f]+)\.([0-9a-f]+)/)
  let me = null, fam = null
  if (raw) { fam = env.FAMILY.getByName(raw[1]); me = await fam.who(raw[2], raw[3]); if (me?.touch && me.role === 'parent') ctx.waitUntil(reg.seen(me.email)) }

  if (path === 'live') {
    if (req.headers.get('upgrade') !== 'websocket') return bad('Expected a websocket', 426)
    if (!me || !origin) return bad('Please sign in', 401)
    return fam.fetch(new Request(`https://family/live?id=${me.id}`, { headers: { upgrade: 'websocket' } }))
  }
  if (req.method !== 'POST') return bad('Not found', 404)
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return bad('Not allowed', 415)
  const text = await req.text()
  if (text.length > 6_000_000) return bad('That is too much at once', 413)
  let b
  try { b = JSON.parse(text || '{}') } catch { return bad('That could not be read') }
  if (!b || typeof b !== 'object') return bad('That could not be read')

  const device = () => { const u = req.headers.get('user-agent') || ''; return /iPad/.test(u) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /CrOS/.test(u) ? 'Chromebook' : 'Device' }
  async function enter(family, opts, extra = {}) {
    const token = await env.FAMILY.getByName(family).signIn({ name: device(), ...opts })
    return json({ ok: true, family, role: opts?.role || 'parent', kid: opts?.kid || null, ...extra }, 200, { 'set-cookie': cookie(`${family}.${token}`, 180 * 86400) })
  }

  switch (path) {
    case 'signup': {
      const email = cleanEmail(b.email), pw = cleanPw(b.pw)
      if (!email || !pw) return bad('Check the email and password')
      if (b.adult !== true) return bad('A parent or guardian needs to make the account')
      if (await slow('signup', 10, HOUR)) return bad(TOO_MANY, 429)
      const made = await acct(email).create(email, pw)
      if (!made) return bad('There is already an account with that email. Try signing in', 409)
      await env.FAMILY.getByName(made.family).start(email)
      await reg.add(email)
      return enter(made.family, {}, { email, recovery: made.recovery })
    }
    case 'login': {
      const email = cleanEmail(b.email), pw = cleanPw(b.pw)
      if (await slow('login', 30, 10 * MIN)) return bad(TOO_MANY, 429)
      const r = email && pw ? await acct(email).check(pw) : { ok: false }
      if (r.disabled) return bad('This account is turned off. Please contact support', 403)
      if (!r.ok) return bad(r.wait ? TOO_MANY : 'That email and password do not match', r.wait ? 429 : 401)
      return enter(r.family, {}, { email })
    }
    case 'forgot': { // the same answer whether or not the account exists
      const email = cleanEmail(b.email)
      if (await slow('forgot', 6, HOUR)) return bad(TOO_MANY, 429)
      if (email && env.RESEND_API_KEY && await env.SLOT.getByName(`mail:${email}`).hit(3, HOUR)) {
        ctx.waitUntil((async () => { const t = await acct(email).startReset(); if (t) await sendEmail(env, email, 'Reset your Homeschool Companion password', `Use this link within one hour to pick a new password:\n\n${url.origin}/#reset=${encodeURIComponent(email)}&t=${t}\n\nIf you did not ask for this, you can ignore this email. Your password has not changed.`) })())
      }
      return json({ ok: true })
    }
    case 'reset': {
      const email = cleanEmail(b.email), pw = cleanPw(b.pw)
      if (await slow('reset', 15, HOUR)) return bad(TOO_MANY, 429)
      const r = email && pw ? await acct(email).finishReset({ token: b.token, code: b.code, pw }) : null
      if (r?.wait) return bad(TOO_MANY, 429)
      if (!r) return bad(b.token ? 'That link has expired. Ask for a new one' : 'That email and recovery code do not match', 401)
      await env.FAMILY.getByName(r.family).signOutAll() // whoever had the old password is out
      return enter(r.family, {}, { email, recovery: r.recovery })
    }
    case 'join': {
      if (await slow('join', 10, 10 * MIN)) return bad(TOO_MANY, 429)
      const code = tidy(b.code)
      const v = code.length === 8 ? await env.SLOT.getByName(`code:${code}`).take() : null
      if (!v) return bad('That code did not work. Codes last 10 minutes and work once', 401)
      return enter(v.family, { role: 'kid', kid: v.kid })
    }
    case 'logout': if (me) await fam.signOut(me.id); return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) })
  }

  if (path.startsWith('admin/')) return admin(env, path.slice(6), b, req, { slow, acct, reg, url })
  if (!me) return bad('Please sign in', 401)

  if (path === 'me') return json({ email: me.role === 'parent' ? me.email : null, role: me.role, kid: me.kid, family: raw[1], id: me.id })
  if (path === 'sync') {
    const since = Number.isSafeInteger(b.since) && b.since >= 0 ? b.since : 0
    const list = Array.isArray(b.changes) ? b.changes : []
    if (list.length > MAX_BATCH) return bad('That is too much at once', 413)
    for (const c of list) if (!Array.isArray(c) || typeof c[0] !== 'string' || !c[0] || c[0].length > 200 || !(c[1] === null || (typeof c[1] === 'string' && c[1].length <= MAX_VALUE))) return bad('That could not be saved')
    const r = await fam.sync(me, since, list)
    return r.error ? bad('This family has reached its storage limit', 507) : json(r)
  }

  // the rest is for parents
  if (me.role !== 'parent') return bad('Ask a grown up to do this on their device', 403)
  switch (path) {
    case 'devices': return json({ devices: (await fam.devices()).map((d) => ({ ...d, here: d.id === me.id })) })
    case 'devices/remove': if (typeof b.id === 'string') await fam.signOut(b.id); return json({ ok: true })
    case 'code': {
      if (await slow('code', 30, HOUR)) return bad(TOO_MANY, 429)
      const code = letters(8)
      await env.SLOT.getByName(`code:${code}`).set({ family: raw[1], kid: typeof b.kid === 'string' ? b.kid.slice(0, 40) : null }, 10 * MIN)
      return json({ code: group(code) })
    }
  }
  // these ask for the password again
  if (['password', 'recovery', 'delete'].includes(path)) {
    const r = await acct(me.email).check(cleanPw(b.old) || '')
    if (!r.ok) return bad(r.wait ? TOO_MANY : 'That password is not right', r.wait ? 429 : 401)
    if (path === 'recovery') return json({ recovery: await acct(me.email).newRecovery() })
    if (path === 'password') { const pw = cleanPw(b.pw); if (!pw) return bad('Check the new password'); await acct(me.email).change(pw); await fam.signOut(me.id, true); return json({ ok: true }) }
    await erase(env, me.email, reg)
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) })
  }
  return bad('Not found', 404)
}

async function erase(env, email, reg) {
  const family = await env.ACCOUNT.getByName(email).remove()
  if (family) await env.FAMILY.getByName(family).wipe()
  await reg.drop(email)
}

// Staff: see accounts and help people back in. No family data is ever shown here.
async function admin(env, path, b, req, { slow, acct, reg, url }) {
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 16) return bad('The staff page is not set up', 404)
  if (!same(await sha(req.headers.get('x-admin-key') || ''), await sha(env.ADMIN_KEY))) return bad(await slow('admin', 10, HOUR) ? 'Too many tries. Please wait a few minutes' : 'That key is not right', 401)
  if (path === 'stats') return json(await reg.stats())
  if (path === 'list') { const rows = await reg.list(String(b.q || ''), Math.max(0, Number(b.page) || 0)); return json({ rows: rows.slice(0, 10), more: rows.length > 10 }) }
  const email = cleanEmail(b.email)
  if (!email) return bad('Pick an account')
  if (path === 'reset') { const t = await acct(email).startReset(DAY); return t ? json({ link: `${url.origin}/#reset=${encodeURIComponent(email)}&t=${t}` }) : bad('That account is off or gone', 404) }
  if (path === 'disable' || path === 'enable') { const off = path === 'disable'; const f = await acct(email).setDisabled(off); if (!f) return bad('No such account', 404); await env.FAMILY.getByName(f).setDisabled(off); await reg.flag(email, off); return json({ ok: true }) }
  if (path === 'delete') { await erase(env, email, reg); return json({ ok: true }) }
  return bad('Not found', 404)
}
