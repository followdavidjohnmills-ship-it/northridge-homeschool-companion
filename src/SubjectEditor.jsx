import { useRef, useState } from 'react'
import { CURRICULA } from './data.js'
import { CoverPicker, SubjectArt } from './covers.jsx'
import { addSubject, removeSubject, scheduleSubject, setSubjectMode, today, update, useStore } from './store.js'
import { DayPicker, Field, Modal, toast } from './ui.jsx'

// Turn raw text from a table of contents (typed, pasted or read from a photo) into lesson titles.
export function cleanLessonLines(text) {
  return text.split(/\r?\n/)
    .map((l) => l.replace(/\s*[.·…_]{2,}.*$/, '').replace(/\s+\d{1,4}\s*$/, '').replace(/^[\s•*\-–|]+/, '').trim())
    .filter((l) => l.length >= 3 && /[a-z]/i.test(l) && !/^(table of )?contents$/i.test(l))
}

export async function readPhotoText(file, onProgress) {
  const { createWorker } = await import('tesseract.js')
  const base = new URL('./ocr/', document.baseURI).href
  const worker = await createWorker('eng', 1, {
    workerPath: base + 'worker.min.js', corePath: base, langPath: base, workerBlobURL: false,
    logger: (m) => m.status === 'recognizing text' && onProgress?.(Math.round(m.progress * 100)),
  })
  try { const { data } = await worker.recognize(file); return data.text } finally { await worker.terminate() }
}

export function CurriculumList() {
  return (<datalist id="curricula">{CURRICULA.map((c) => <option key={c} value={c} />)}</datalist>)
}

// The lesson source picker, shared by setup and the subject editor.
export function LessonPlanFields({ plan, onChange }) {
  const [busy, setBusy] = useState(null)
  const fileRef = useRef()
  const listText = (plan.list || []).join('\n')
  async function onPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(0)
    try {
      const text = await readPhotoText(file, setBusy)
      const lines = cleanLessonLines(text)
      if (!lines.length) toast('No lesson titles found in that photo. Try a closer, brighter shot')
      else { onChange({ type: 'list', list: [...(plan.list || []), ...lines] }); toast(`Found ${lines.length} lines. Check them over before saving`) }
    } catch { toast('The photo reader could not load. Check your connection, or type the list instead') }
    setBusy(null)
  }
  return (
    <div className="plan-fields">
      <div className="seg" role="radiogroup" aria-label="Lessons">
        {[['open', 'No lesson list'], ['numbered', 'Numbered lessons'], ['list', 'My own list']].map(([id, label]) => (
          <button type="button" key={id} role="radio" aria-checked={plan.type === id} className={plan.type === id ? 'on' : ''} onClick={() => onChange(id === 'numbered' ? { type: id, start: plan.start || 1, label: plan.label || 'Lesson', total: plan.total || null } : id === 'list' ? { type: id, list: plan.list || [] } : { type: id })}>{label}</button>
        ))}
      </div>
      {plan.type === 'open' && <p className="hint">The subject shows up on its days with a checkbox. Good for reading time, practice and open ended work</p>}
      {plan.type === 'numbered' && (
        <div className="row">
          <Field label="Call each one"><input value={plan.label} onChange={(e) => onChange({ ...plan, label: e.target.value })} placeholder="Lesson" /></Field>
          <Field label="Start at"><input type="number" min="1" inputMode="numeric" value={plan.start} onChange={(e) => onChange({ ...plan, start: Math.max(1, parseInt(e.target.value, 10) || 1) })} /></Field>
          <Field label="Last one"><input type="number" min="1" inputMode="numeric" value={plan.total || ''} onChange={(e) => onChange({ ...plan, total: parseInt(e.target.value, 10) || null })} placeholder="Optional" /></Field>
          <p className="hint">Add the last number and you get a finish date</p>
        </div>
      )}
      {plan.type === 'list' && (
        <>
          <Field label="One lesson per line" hint={`${(plan.list || []).length} lessons`}>
            <textarea rows={7} value={listText} onChange={(e) => onChange({ ...plan, list: e.target.value.split('\n') })} onBlur={() => onChange({ ...plan, list: (plan.list || []).map((l) => l.trim()).filter(Boolean) })} placeholder={'Unit 1: Place Value\nUnit 2: Addition\nUnit 3: Subtraction'} />
          </Field>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
          <button type="button" className="btn ghost" disabled={busy !== null} onClick={() => fileRef.current.click()}>
            {busy !== null ? `Reading the photo ${busy}%` : 'Snap or upload the table of contents'}
          </button>
          <p className="hint">The photo is read right on this device and never uploaded. Lay the page flat in good light, then fix any lines it got wrong</p>
        </>
      )}
    </div>
  )
}

export default function SubjectEditor({ subjectId, kidId, onClose }) {
  const s = useStore()
  const existing = s.subjects.find((x) => x.id === subjectId)
  const allowed = [1, 2, 3, 4, 5, 6, 0].filter((d) => s.family.schoolDays.includes(d))
  const [f, setF] = useState(() => existing ? structuredClone(existing) : { name: '', curriculum: '', mode: 'fixed', days: allowed.filter((d) => d !== s.family.coopDay), plan: { type: 'open' } })
  const [alsoAll, setAlsoAll] = useState(false)
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const valid = f.name.trim() && !(f.plan.type === 'numbered' && f.plan.total && f.plan.total < f.plan.start) && (f.mode === 'loop' || f.days.length)
  function saveIt() {
    const plan = f.plan.type === 'list' ? { ...f.plan, list: f.plan.list.map((l) => l.trim()).filter(Boolean) } : f.plan
    update((d) => {
      if (existing) {
        const sub = d.subjects.find((x) => x.id === existing.id)
        Object.assign(sub, { name: f.name.trim(), curriculum: f.curriculum.trim(), days: f.days, plan, cover: f.cover || null })
        if (sub.mode !== f.mode) setSubjectMode(d, sub, f.mode)
        else scheduleSubject(d, sub, today())
      } else {
        const targets = alsoAll ? d.kids.map((k) => k.id) : [kidId]
        targets.forEach((id) => addSubject(d, { kidId: id, name: f.name.trim(), curriculum: f.curriculum.trim(), mode: f.mode, days: f.days, plan: structuredClone(plan) }).cover = f.cover || null)
      }
    })
    toast(existing ? 'Subject saved and the schedule is updated' : 'Subject added')
    onClose()
  }
  return (
    <Modal title={existing ? 'Edit subject' : 'Add a subject'} onClose={onClose}>
      <CurriculumList />
      <Field label="Subject"><input autoFocus={!existing} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Math" /></Field>
      <Field label="Curriculum or book" hint="Pick a common one or type anything"><input list="curricula" value={f.curriculum} onChange={(e) => set({ curriculum: e.target.value })} placeholder="Optional" /></Field>
      <CoverPicker value={f.cover} onChange={(cover) => set({ cover })}><SubjectArt name={f.name} /></CoverPicker>
      <span className="field-label">How it fits the week</span>
      <div className="seg" role="radiogroup" aria-label="Schedule type">
        <button type="button" role="radio" aria-checked={f.mode === 'fixed'} className={f.mode === 'fixed' ? 'on' : ''} onClick={() => set({ mode: 'fixed' })}>Set days</button>
        <button type="button" role="radio" aria-checked={f.mode === 'loop'} className={f.mode === 'loop' ? 'on' : ''} onClick={() => set({ mode: 'loop' })}>Loop</button>
      </div>
      {f.mode === 'fixed' ? <DayPicker value={f.days} onChange={(days) => set({ days })} allowed={allowed} /> : <p className="hint">Loop subjects take turns. Whichever is next comes up on Today and moves on only when it gets done</p>}
      <span className="field-label">Lessons</span>
      <LessonPlanFields plan={f.plan} onChange={(plan) => set({ plan })} />
      {!existing && s.kids.length > 1 && <label className="switch-row"><input type="checkbox" checked={alsoAll} onChange={(e) => setAlsoAll(e.target.checked)} /> Add for every child</label>}
      <div className="modal-actions">
        {existing && <button className="btn danger" onClick={() => { update((d) => removeSubject(d, existing.id), { undoable: true }); toast('Subject removed. Finished lessons stay in the record'); onClose() }}>Remove</button>}
        <button className="btn primary" disabled={!valid} onClick={saveIt}>{existing ? 'Save subject' : 'Add subject'}</button>
      </div>
    </Modal>
  )
}
