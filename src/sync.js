// Keeps this device and the family's account the same. The plan is cut into small records (one per
// lesson, chore, book and so on). Only records that changed are sent, and only newer ones come back,
// so two people can work at once. Offline changes wait on the device and go up later.
import { useSyncExternalStore } from 'react'
import { setKidDevice } from './kidmode.js'
import { applyRemote, blankState, getState, onChange, replaceState } from './store.js'

const LISTS = ['kids', 'subjects', 'items', 'loopLog', 'books', 'trips', 'samples', 'lessons', 'results', 'chores', 'rewards', 'spends', 'shelf', 'notes', 'grocery']
const ORDERED = ['kids', 'subjects', 'lessons', 'chores', 'rewards', 'shelf', 'notes', 'grocery']
const MAPS = ['attendance', 'choreLog', 'readLog', 'timers', 'loop', 'meals', 'pending']
const HERE_ONLY = ['view', 'sample'] // choices that belong to this device

export function flatten(s) {
  const m = new Map()
  m.set('f/~setup', JSON.stringify(!!s.setupDone))
  for (const k in s.family) if (!HERE_ONLY.includes(k) && s.family[k] !== undefined) m.set(`f/${k}`, JSON.stringify(s.family[k]))
  for (const c of LISTS) for (const x of s[c]) m.set(`${c}/${x.id}`, JSON.stringify(x))
  for (const c of ORDERED) m.set(`o/${c}`, JSON.stringify(s[c].map((x) => x.id)))
  for (const c of MAPS) for (const k in s[c]) m.set(`${c}/${k}`, JSON.stringify(s[c][k]))
  return m
}
export function unflatten(m, keep = {}) {
  const s = blankState()
  const order = {}
  for (const [key, text] of m) {
    const i = key.indexOf('/'), c = key.slice(0, i), k = key.slice(i + 1)
    let v
    try { v = JSON.parse(text) } catch { continue }
    if (c === 'f') { if (k === '~setup') s.setupDone = v; else s.family[k] = v }
    else if (c === 'o') order[k] = v
    else if (LISTS.includes(c)) s[c].push(v)
    else if (MAPS.includes(c)) s[c][k] = v
  }
  for (const c of ORDERED) if (order[c]) { const at = new Map(order[c].map((id, i) => [id, i])); s[c].sort((a, b) => (at.get(a.id) ?? 1e9) - (at.get(b.id) ?? 1e9)) }
  HERE_ONLY.forEach((k) => { if (keep[k] !== undefined) s.family[k] = keep[k] })
  return s
}

const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* memory only */ } } }
let meta = store.get('nhc.sync') // { family, email, role, kid, rev }
let shadow = new Map(Object.entries(store.get('nhc.shadow') || {})) // what the account has, as far as we know
let st = { server: null, me: meta, status: meta ? 'saving' : 'off' } // server: null while checking, false when there is none
const ls = new Set()
const set = (p) => { st = { ...st, ...p }; ls.forEach((l) => l()) }
export const useAccount = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => st)
const kidOf = () => setKidDevice(meta?.role === 'kid' ? { kidId: meta.kid } : null)
kidOf()
function keep() { store.set('nhc.sync', meta); store.set('nhc.shadow', meta ? Object.fromEntries(shadow) : null) }

export class ApiError extends Error { constructor(m, status) { super(m); this.status = status } }
export async function api(path, body = {}, headers = {}) {
  let r
  try { r = await fetch(`./api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), credentials: 'same-origin' }) } catch { throw new ApiError('You are offline. Try again when you are connected', 0) }
  let d = {}
  try { d = await r.json() } catch { /* not ours */ }
  if (!r.ok) throw new ApiError(d.error || 'Something went wrong. Please try again', r.status)
  return d
}

// The password is stretched here, so the server never sees it.
export async function stretch(email, password) {
  const e = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', e.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode(`homeschool-companion:${email.trim().toLowerCase()}`), iterations: 600000 }, key, 256)
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ---------- the sync itself ----------
let busy = false, again = false, timer = null, ws = null, wsWait = 2000
const waiting = (cur) => { const out = []; for (const [k, v] of cur) if (shadow.get(k) !== v) out.push([k, v]); for (const k of shadow.keys()) if (!cur.has(k)) out.push([k, null]); return out }
export const unsaved = () => (meta ? waiting(flatten(getState())).length : 0)

function takeIn(list, before) {
  const s = getState()
  const now = flatten(s)
  const mine = []
  for (const [k, v] of list) {
    v === null ? shadow.delete(k) : shadow.set(k, v)
    if (now.get(k) !== before.get(k)) continue // changed here while we were talking: ours goes up next
    if ((now.get(k) ?? null) !== v) { v === null ? now.delete(k) : now.set(k, v); mine.push([k, v]) }
  }
  if (!mine.length) return
  const patch = (old) => { const m = flatten(old); mine.forEach(([k, v]) => (v === null ? m.delete(k) : m.set(k, v))); return unflatten(m, old.family) }
  applyRemote(unflatten(now, s.family), patch)
}

export async function syncNow() {
  if (!meta || meta.out) return
  if (busy) { again = true; return }
  busy = true
  set({ status: 'saving' })
  try {
    for (let guard = 0; guard < 200; guard++) {
      const cur = flatten(getState())
      const all = waiting(cur), send = all.slice(0, 800)
      const r = await api('sync', { since: meta.rev, changes: send })
      if (!meta) return
      send.forEach(([k, v]) => (v === null ? shadow.delete(k) : shadow.set(k, v)))
      takeIn([...r.changes, ...r.force], cur)
      meta.rev = r.rev
      keep()
      if (!r.more && all.length <= send.length && !again) break
      again = false
    }
    set({ status: 'saved', me: meta })
  } catch (e) {
    if (e.status === 401 || e.status === 403) { if (meta) { meta = { ...meta, out: true }; keep() } closeLive(); set({ status: 'out', me: meta }) }
    else { set({ status: e.status ? 'error' : 'offline', problem: e.message }); clearTimeout(timer); timer = setTimeout(syncNow, 15000) }
  } finally { busy = false }
  if (again) { again = false; syncNow() }
}
onChange(() => { if (!meta || meta.out || busy) { again = busy || again; return } clearTimeout(timer); timer = setTimeout(() => { if (unsaved()) syncNow() }, 700) })

function closeLive() { const w = ws; ws = null; if (w) { w.onclose = null; w.close() } }
function openLive() {
  if (!meta || meta.out || ws || document.visibilityState === 'hidden') return
  const w = new WebSocket(new URL('./api/live', location.href).href.replace(/^http/, 'ws').replace(/#.*$/, ''))
  ws = w
  let ping
  w.onopen = () => { wsWait = 2000; ping = setInterval(() => w.readyState === 1 && w.send('ping'), 45000); syncNow() }
  w.onmessage = (e) => { if (e.data === 'new') syncNow() }
  w.onclose = (e) => { clearInterval(ping); ws = null; if (e.code === 4001) return syncNow(); setTimeout(openLive, wsWait); wsWait = Math.min(wsWait * 2, 60000) }
}
addEventListener('online', () => { checkServer(); syncNow(); openLive() })
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { syncNow(); openLive() } else closeLive() })

// Is there an account server here? The preview on GitHub has none, and the app then stays on this device.
export async function checkServer() {
  if (!/^https?:$/.test(location.protocol)) return set({ server: false })
  try { const r = await fetch('./api/health', { cache: 'no-store' }); const d = r.ok ? await r.json() : null; set({ server: d?.ok ? d : false }) } catch { set({ server: meta || st.server ? { ...(st.server || {}), ok: true } : false }) }
}
export async function startAccount() {
  await checkServer()
  if (meta && !meta.out) { await syncNow(); openLive() }
  else if (meta) set({ status: 'out' })
}

// ---------- signing in and out ----------
const real = (s) => s.setupDone && !s.family.sample && s.kids.length > 0
export const hasLocalFamily = () => !meta && real(getState())
// After a sign in, the account's copy wins. After a sign up, this device's family goes up.
async function enter(r, { isNew = false } = {}) {
  const back = meta?.family === r.family
  if (!back) {
    const old = getState()
    meta = { family: r.family, email: r.email || null, role: r.role, kid: r.kid, rev: 0 }
    shadow = new Map()
    if (isNew) { if (!real(old)) replaceState(blankState()) }
    else {
      if (real(old)) store.set('nhc.before', old)
      const m = new Map()
      for (let g = 0; g < 200; g++) { const p = await api('sync', { since: meta.rev, changes: [] }); p.changes.forEach(([k, v]) => (v === null ? m.delete(k) : m.set(k, v))); meta.rev = p.rev; if (!p.more) break }
      shadow = new Map(m)
      replaceState(unflatten(m))
    }
  } else { meta = { ...meta, email: r.email || meta.email, role: r.role, kid: r.kid }; delete meta.out }
  keep(); kidOf()
  set({ me: meta, status: 'saving' })
  closeLive(); openLive()
  await syncNow()
}
export async function signUp(email, password) { const r = await api('signup', { email, pw: await stretch(email, password), adult: true }); set({ newCode: r.recovery }); await enter(r, { isNew: true }) }
export async function signIn(email, password) { await enter(await api('login', { email, pw: await stretch(email, password) })) }
export async function resetWith({ email, token, code, password }) { const r = await api('reset', { email, token, code, pw: await stretch(email, password) }); set({ newCode: r.recovery }); await enter(r) }
export const codeSaved = () => set({ newCode: null }) // the recovery code screen stays up until the parent says it is saved
export async function joinWith(code) { await enter(await api('join', { code })) }
function forget() { closeLive(); clearTimeout(timer); meta = null; shadow = new Map(); keep(); kidOf(); replaceState(blankState()); set({ me: null, status: 'off' }) }
export async function signOut() { try { await api('logout') } catch { /* offline: the device still forgets */ } forget() }
export async function deleteAccount(password) { await api('delete', { old: await stretch(meta.email, password) }); forget() }
export const withPassword = async (path, password, extra = {}) => api(path, { old: await stretch(meta.email, password), ...extra })
