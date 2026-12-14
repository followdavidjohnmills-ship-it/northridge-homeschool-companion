// Make a Lesson server for Northridge Homeschool Companion.
//
// What it does: takes a lesson request from the app, asks Claude for the lesson, sends it back.
// What it keeps: only counters (lessons used per family per month, requests per day). Uploaded pages
// are sent to Claude for this one request and are never written anywhere. Lessons are not stored;
// the app keeps them on the family's own device. Requests never carry a child's name: the app sends
// a grade, a subject and a topic, and a random family code that is not tied to any person.
import { DurableObject } from 'cloudflare:workers'
import { CHECK_SCHEMA, LESSON_SCHEMA, SYSTEM, checkPrompt, lessonPrompt } from './prompts.js'

// US dollars per million tokens (input, output), from Anthropic's price list, Dec 2026.
export const PRICES = {
  'claude-haiku-5-5': [0.10, 0.50],
  'claude-sonnet-5-5': [2, 10],
  'claude-opus-5-5': [4, 20],
}
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_FILES = 3
const MAX_IMAGE_B64 = 5_500_000 // about 4 MB of image
const MAX_PDF_B64 = 11_000_000 // about 8 MB of PDF
const MAX_PDF_PAGES = 10

// ---------- counters ----------
export class Counter extends DurableObject {
  // Adds one to a counter if it is under the limit. Single threaded, so two taps can't both slip in.
  async take(key, limit) {
    const used = (await this.ctx.storage.get(key)) || 0
    if (used >= limit) return { ok: false, used, limit }
    await this.ctx.storage.put(key, used + 1)
    return { ok: true, used: used + 1, limit }
  }
  async give(key) { const used = (await this.ctx.storage.get(key)) || 0; if (used > 0) await this.ctx.storage.put(key, used - 1) }
  async peek(keys) { const out = {}; for (const k of keys) out[k] = (await this.ctx.storage.get(k)) || 0; return out }
  // Daily keys are only needed for a day or two.
  async sweep(prefix, keep) {
    const all = await this.ctx.storage.list({ prefix })
    const old = [...all.keys()].filter((k) => !keep.some((d) => k.includes(d)))
    if (old.length) await this.ctx.storage.delete(old.slice(0, 128))
  }
}

const month = () => new Date().toISOString().slice(0, 7)
const day = () => new Date().toISOString().slice(0, 10)
const yesterday = () => new Date(Date.now() - 864e5).toISOString().slice(0, 10)
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d)

function corsHeaders(req, env) {
  const origin = req.headers.get('Origin') || ''
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
  const ok = allowed.includes(origin)
  return { ok, headers: ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Family, X-Pass', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : { Vary: 'Origin' } }
}
const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } })

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

// Paid pass seam: when PASS_SECRET is set, a pass from the store (payload.signature, signed with
// HMAC SHA-256) raises this family's limit. Without it, every family gets MONTHLY_LIMIT.
async function lessonLimit(req, env, family) {
  const base = num(env.MONTHLY_LIMIT, 20)
  const pass = req.headers.get('X-Pass')
  if (!env.PASS_SECRET || !pass) return base
  try {
    const [payload, sig] = pass.split('.')
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.PASS_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const want = b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))))
    if (want !== sig) return base
    const p = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    if (p.fam !== family || !(p.exp > Date.now() / 1000)) return base
    return num(env.PASS_LIMIT, 200)
  } catch { return base }
}

function countPdfPages(b64) {
  const bin = atob(b64)
  const m = bin.match(/\/Type\s*\/Page(?![a-zA-Z])/g)
  return m ? m.length : 0
}

// Checks what the app sent. Returns an error message or null.
function checkFiles(files) {
  if (!Array.isArray(files)) return null
  if (files.length > MAX_FILES) return `At most ${MAX_FILES} pages at a time`
  for (const f of files) {
    if (!f || typeof f.data !== 'string') return 'A page could not be read'
    if (f.type === 'image') {
      if (!IMAGE_TYPES.includes(f.media_type)) return 'Photos must be JPEG, PNG or WebP'
      if (f.data.length > MAX_IMAGE_B64) return 'That photo is too large'
    } else if (f.type === 'pdf') {
      if (f.data.length > MAX_PDF_B64) return 'That PDF is too large. Upload just the pages you need'
      const pages = countPdfPages(f.data)
      if (pages > MAX_PDF_PAGES) return `That PDF has ${pages} pages. Upload ${MAX_PDF_PAGES} or fewer`
    } else return 'Only photos and PDFs can be used'
  }
  return null
}

async function askClaude(env, system, content, schema, maxTokens) {
  const model = env.MODEL || 'claude-haiku-5-5'
  const res = await fetch(`${env.ANTHROPIC_BASE || 'https://api.anthropic.com'}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: 'user', content }], output_config: { format: { type: 'json_schema', schema } } }),
  })
  if (!res.ok) { const e = new Error('ai'); e.status = res.status; throw e }
  const out = await res.json()
  if (out.stop_reason === 'max_tokens' || out.stop_reason === 'refusal') { const e = new Error('ai'); e.status = 422; e.reason = out.stop_reason; throw e }
  const text = (out.content || []).find((b) => b.type === 'text')?.text || ''
  const data = JSON.parse(text)
  const u = out.usage || {}
  const input = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0)
  const output = u.output_tokens || 0
  const [pi, po] = PRICES[model] || PRICES['claude-haiku-5-5']
  const cost = Math.round(((input * pi + output * po) / 1e6) * 1e6) / 1e6
  return { data, usage: { input, output }, cost, model }
}

function contentFor(text, files) {
  const blocks = []
  for (const f of files || []) {
    if (f.type === 'image') blocks.push({ type: 'image', source: { type: 'base64', media_type: f.media_type, data: f.data } })
    if (f.type === 'pdf') blocks.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data } })
  }
  blocks.push({ type: 'text', text })
  return blocks
}

// Keep the lesson in the shape the app expects, whatever comes back.
const s = (v, n = 1200) => String(v ?? '').slice(0, n)
const list = (v, n, f) => (Array.isArray(v) ? v.slice(0, n).map(f).filter(Boolean) : [])
function choiceQ(q) {
  const choices = list(q?.choices, 4, (c) => s(c, 200))
  if (choices.length !== 4) return null
  const answer = Math.max(0, Math.min(3, Math.trunc(Number(q.answer)) || 0))
  return { question: s(q.question, 400), choices, answer, ...(q.explain !== undefined ? { explain: s(q.explain, 300) } : {}), ...(q.skill !== undefined ? { skill: s(q.skill, 60) } : {}) }
}
// Goals are "I can" statements (Dec 14). If the model words it another way, it is turned around.
export function iCan(g) {
  const t = String(g || '').trim().replace(/\.+$/, '')
  if (!t || /^i can\b/i.test(t)) return t.replace(/^i can/i, 'I can')
  const m = /^(?:you will(?: be able to)?|students? will(?: be able to)?|learners? will|we will|to)\s+(.*)$/i.exec(t)
  return m ? `I can ${m[1]}` : t
}
export function tidyLesson(d) {
  return {
    status: d?.status === 'unsuitable' ? 'unsuitable' : 'ok',
    parentMessage: s(d?.parentMessage, 600),
    title: s(d?.title, 120).replace(/\.+$/, ''),
    subject: s(d?.subject, 40),
    skill: s(d?.skill, 80),
    goal: iCan(s(d?.goal, 300)),
    teach: list(d?.teach, 5, (p) => s(p, 1500)),
    vocab: list(d?.vocab, 10, (v) => (v?.word ? { word: s(v.word, 60), meaning: s(v.meaning, 240) } : null)),
    guided: list(d?.guided, 5, (g) => (g?.prompt ? { prompt: s(g.prompt, 500), hint: s(g.hint, 300), answer: s(g.answer, 500) } : null)),
    independent: list(d?.independent, 8, (g) => (g?.prompt ? { prompt: s(g.prompt, 500), answer: s(g.answer, 500) } : null)),
    activity: { title: s(d?.activity?.title, 120), steps: list(d?.activity?.steps, 8, (x) => s(x, 300)), materials: list(d?.activity?.materials, 10, (x) => s(x, 80)) },
    discussion: list(d?.discussion, 6, (x) => s(x, 300)),
    check: list(d?.check, 5, choiceQ),
    parentTips: list(d?.parentTips, 4, (x) => s(x, 300)),
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    const cors = corsHeaders(req, env)
    if (req.method === 'OPTIONS') return new Response(null, { status: cors.ok ? 204 : 403, headers: cors.headers })
    if (url.pathname === '/' || url.pathname === '/v1/health') return json({ ok: true, service: 'Make a Lesson', ready: !!env.ANTHROPIC_API_KEY, model: env.MODEL || 'claude-haiku-5-5' }, 200, cors.headers)
    if (!cors.ok) return json({ error: 'origin' }, 403, cors.headers)

    const family = req.headers.get('X-Family') || ''
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(family)) return json({ error: 'family' }, 400, cors.headers)
    const fam = env.COUNTER.get(env.COUNTER.idFromName(`f:${family}`))
    const m = month()
    const lessonCap = await lessonLimit(req, env, family)
    const checkCap = num(env.CHECK_LIMIT, 20)

    if (url.pathname === '/v1/usage' && req.method === 'GET') {
      const u = await fam.peek([`lesson:${m}`, `check:${m}`])
      return json({ month: m, lessons: { used: u[`lesson:${m}`], limit: lessonCap }, checks: { used: u[`check:${m}`], limit: checkCap }, ready: !!env.ANTHROPIC_API_KEY }, 200, cors.headers)
    }
    const isLesson = url.pathname === '/v1/lesson', isCheck = url.pathname === '/v1/check'
    if (!(isLesson || isCheck) || req.method !== 'POST') return json({ error: 'not_found' }, 404, cors.headers)
    if (Number(req.headers.get('Content-Length') || 0) > 14_000_000) return json({ error: 'too_big', message: 'That upload is too large' }, 413, cors.headers)
    if (!env.ANTHROPIC_API_KEY) return json({ error: 'not_set_up', message: 'The lesson maker is not switched on yet' }, 503, cors.headers)

    let body
    try { body = await req.json() } catch { return json({ error: 'bad_request' }, 400, cors.headers) }
    if (isLesson) {
      if (!['own', 'upload', 'book', 'check'].includes(body.mode)) return json({ error: 'bad_request' }, 400, cors.headers)
      if (body.mode === 'own' && !String(body.topic || '').trim()) return json({ error: 'bad_request', message: 'Add a topic' }, 400, cors.headers)
      if (body.mode === 'upload' && !(body.files || []).length) return json({ error: 'bad_request', message: 'Add a photo or a PDF' }, 400, cors.headers)
      if (body.mode === 'book' && !String(body.book?.title || '').trim()) return json({ error: 'bad_request', message: 'Add the book title' }, 400, cors.headers)
      const bad = checkFiles(body.files)
      if (bad) return json({ error: 'bad_file', message: bad }, 400, cors.headers)
    } else if (!String(body.subject || '').trim()) return json({ error: 'bad_request', message: 'Pick a subject' }, 400, cors.headers)

    // Caps for the whole service and per network address (the address is only kept as a short hash
    // for the day, then swept).
    const global = env.COUNTER.get(env.COUNTER.idFromName('global'))
    const d = day()
    const g = await global.take(`all:${d}`, num(env.GLOBAL_DAILY_LIMIT, 1500))
    if (!g.ok) return json({ error: 'busy', message: 'The lesson maker has reached its limit for today. Try again tomorrow' }, 429, cors.headers)
    const ipKey = `ip:${d}:${await sha((req.headers.get('CF-Connecting-IP') || 'none') + d)}`
    const ip = await global.take(ipKey, num(env.IP_DAILY_LIMIT, 60))
    if (!ip.ok) { await global.give(`all:${d}`); return json({ error: 'busy', message: 'Too many lessons from this connection today. Try again tomorrow' }, 429, cors.headers) }
    if (Math.random() < 0.02) global.sweep('ip:', [d, yesterday()]).catch(() => {})

    const kind = isLesson ? 'lesson' : 'check'
    const key = `${kind}:${m}`
    const t = await fam.take(key, isLesson ? lessonCap : checkCap)
    if (!t.ok) return json({ error: 'limit', message: isLesson ? `You have made all ${t.limit} lessons for this month` : `You have used all ${t.limit} quick checks for this month`, used: t.used, limit: t.limit }, 429, cors.headers)

    try {
      if (isLesson) {
        const r = await askClaude(env, SYSTEM, contentFor(lessonPrompt(body), body.files), LESSON_SCHEMA, 6000)
        const lesson = tidyLesson(r.data)
        if (lesson.status === 'ok' && (!lesson.check.length || !lesson.teach.length)) throw Object.assign(new Error('shape'), { status: 422 })
        return json({ lesson, usage: r.usage, cost: r.cost, model: r.model, used: t.used, limit: t.limit }, 200, cors.headers)
      }
      const r = await askClaude(env, SYSTEM, [{ type: 'text', text: checkPrompt(body) }], CHECK_SCHEMA, 3000)
      const questions = list(r.data?.questions, 10, choiceQ).map((q) => ({ ...q, skill: q.skill || 'General' }))
      if (r.data?.status !== 'unsuitable' && questions.length < 3) throw Object.assign(new Error('shape'), { status: 422 })
      return json({ status: r.data?.status === 'unsuitable' ? 'unsuitable' : 'ok', parentMessage: s(r.data?.parentMessage, 400), questions, usage: r.usage, cost: r.cost, model: r.model, used: t.used, limit: t.limit }, 200, cors.headers)
    } catch (e) {
      // Nothing was made, so the family gets the lesson back.
      await fam.give(key)
      console.log(`lesson error ${e.status || 'x'} ${e.reason || ''}`) // status only, never the request
      return json({ error: 'ai', message: 'The lesson could not be made right now. Try again in a minute' }, 502, cors.headers)
    }
  },
}
