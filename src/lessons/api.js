// Talks to the Make a Lesson server. What is sent: grade, subject, minutes, the topic or book, an
// optional note, and any page the parent chose to upload (after covering names). Never a child's
// nickname, avatar or anything else about them. The page is not kept anywhere after the lesson is made.
import { familyCode } from '../store.js'

export const LESSON_API = String(import.meta.env.VITE_LESSON_API || '').replace(/\/$/, '')
export const connected = () => !!LESSON_API

export class LessonError extends Error {
  constructor(code, message, extra = {}) { super(message); this.code = code; Object.assign(this, extra) }
}

async function call(path, { method = 'POST', body } = {}) {
  if (!LESSON_API) throw new LessonError('not_set_up', 'The lesson maker is not switched on yet')
  let res
  try {
    res = await fetch(LESSON_API + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Family': familyCode() },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch { throw new LessonError('offline', 'Could not reach the lesson maker. Check the internet connection and try again') }
  let data = {}
  try { data = await res.json() } catch { /* empty */ }
  if (!res.ok) throw new LessonError(data.error || 'error', data.message || 'Something went wrong. Try again in a minute', data)
  return data
}

export const getUsage = () => call('/v1/usage', { method: 'GET' })
export const makeLesson = (req) => call('/v1/lesson', { body: req })
export const makeCheck = (req) => call('/v1/check', { body: req })

// ---------- getting pages ready to send ----------
const toBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob) })

// Photos are shrunk on the device first (long side 1568 pixels), which is plenty to read a page and
// keeps each lesson cheap.
export async function imageToSend(blob, max = 1568) {
  const url = URL.createObjectURL(blob)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height)
    const out = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85))
    return { type: 'image', media_type: 'image/jpeg', data: await toBase64(out) }
  } finally { URL.revokeObjectURL(url) }
}
export const PDF_MAX_BYTES = 8 * 1024 * 1024
export async function pdfToSend(file) {
  if (file.size > PDF_MAX_BYTES) throw new LessonError('too_big', 'That PDF is too large. Upload just the pages you need, or take a photo')
  return { type: 'pdf', media_type: 'application/pdf', data: await toBase64(file) }
}
