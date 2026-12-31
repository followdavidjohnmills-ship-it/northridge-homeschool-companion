import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COPYWORK, GRADES, WRITING_PROMPTS, gradeLabel, gradeNum } from '../data.js'
import { addDays, fmt, today, useStore, weekStart } from '../store.js'
import { MATH_TOPICS, bandFor } from '../print/practice.js'
import { ClipboardSheet, CopyworkSheet, FieldTripSheet, FridgeSheet, MathSheet, PromptSheet, ReadingLogSheet, ReportSheet, SummarySheet } from '../print/Sheets.jsx'
import { LessonSheet } from '../print/LessonSheet.jsx'
import { OWN } from '../brand.js'
import { connected } from '../lessons/api.js'
import { Field, Icon } from '../ui.jsx'

const SHEETS = [
  { id: 'clipboard', name: 'Daily Clipboard Checklist', blurb: 'One page per child with big checkboxes, so kids can work through the day off screen', art: 'list' },
  { id: 'fridge', name: 'Weekly Fridge Schedule', blurb: 'The whole family week on one page', art: 'grid' },
  { id: 'reading', name: 'Reading Log', blurb: 'Books read so far, plus blank rows to keep going by hand', art: 'rows' },
  { id: 'trips', name: 'Field Trip Log', blurb: 'Where you went and what you learned', art: 'rows' },
  { id: 'summary', name: 'Attendance and Portfolio Summary', blurb: 'Attendance totals, activity log, reading list and work samples for an annual evaluation', art: 'report' },
  { id: 'report', name: 'Report Card', blurb: 'Lessons finished, average score and a letter grade for each subject', art: 'report' },
  { id: 'practice', name: 'Practice Sheet', blurb: 'Math drills, copywork or a writing prompt, matched to grade', art: 'math' },
  { id: 'lesson', name: 'Made Lesson', blurb: 'A lesson from Make a Lesson, with room to work and a separate answer key', art: 'lesson' },
].filter((x) => x.id !== 'lesson' || !OWN || connected())

// Make a Lesson opens its lesson straight in Print Studio.
let wantLesson = null
export function printLesson(id) { wantLesson = id; location.hash = '#print' }

function Art({ kind }) {
  const line = (y, w = 30, x = 22) => <rect key={y} x={x} y={y} width={w} height="3" rx="1.5" fill="currentColor" opacity=".35" />
  return (
    <svg viewBox="0 0 64 80" className="sheet-art" aria-hidden="true">
      <rect x="1" y="1" width="62" height="78" rx="4" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8" y="8" width="30" height="5" rx="2" fill="currentColor" />
      {kind === 'list' && [20, 31, 42, 53, 64].map((y) => <g key={y}><rect x="8" y={y - 2} width="8" height="8" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />{line(y)}</g>)}
      {kind === 'grid' && <g stroke="currentColor" strokeWidth="1.2" fill="none"><rect x="8" y="20" width="48" height="50" /><path d="M8 32h48M8 44h48M8 56h48M22 20v50M39 20v50" /></g>}
      {kind === 'rows' && [22, 30, 38, 46, 54, 62, 70].map((y) => <rect key={y} x="8" y={y} width="48" height="1.2" fill="currentColor" opacity=".5" />)}
      {kind === 'report' && <g><rect x="8" y="20" width="14" height="10" rx="2" fill="currentColor" opacity=".25" /><rect x="25" y="20" width="14" height="10" rx="2" fill="currentColor" opacity=".25" /><rect x="42" y="20" width="14" height="10" rx="2" fill="currentColor" opacity=".25" />{[38, 46, 54].map((y) => line(y, 48, 8))}<rect x="8" y="62" width="20" height="12" fill="currentColor" opacity=".2" /><rect x="32" y="62" width="20" height="12" fill="currentColor" opacity=".2" /></g>}
      {kind === 'lesson' && <g><rect x="8" y="18" width="48" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" />{[32, 38, 44].map((y) => line(y, 40, 8))}{[54, 62, 70].map((y) => <g key={y}><circle cx="11" cy={y + 1} r="2.6" fill="none" stroke="currentColor" strokeWidth="1.2" />{line(y, 30, 17)}</g>)}</g>}
      {kind === 'math' && <g fill="currentColor" fontSize="9" fontWeight="700" fontFamily="sans-serif"><text x="10" y="30">7 + 5</text><text x="36" y="30">9 − 4</text><text x="10" y="48">6 × 3</text><text x="36" y="48">8 ÷ 2</text><text x="10" y="66">4 + 9</text><text x="36" y="66">7 × 7</text></g>}
    </svg>
  )
}

let autoPrint = false

export default function PrintStudio() {
  const s = useStore()
  const [sheet, setSheet] = useState(() => (wantLesson ? 'lesson' : null))
  const [o, setO] = useState(() => ({
    kid: 'all', date: today(), week: weekStart(today()), blank: false,
    from: s.family.yearStart, to: today() < s.family.yearEnd ? today() : s.family.yearEnd, showLog: true, showSamples: true, showCalendar: true,
    ptype: 'math', topic: 'Addition', grade: s.kids[0]?.grade || '3', count: 30, seed: 1, answerKey: true,
    cursive: false, copyText: '', copyIdx: 0, repeats: 3, category: 'Story', promptIdx: 0, promptText: '',
    lessonId: (() => { const x = wantLesson || s.lessons[0]?.id || ''; wantLesson = null; return x })(), lessonKey: true, lessonName: true,
  }))
  const set = (patch) => setO((x) => ({ ...x, ...patch }))
  const wrap = useRef(); const [zoom, setZoom] = useState(1)
  useLayoutEffect(() => {
    if (!wrap.current) return
    const ro = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / 816)))
    ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [sheet])
  useEffect(() => { if (sheet && autoPrint) { autoPrint = false; const t = setTimeout(() => window.print(), 350); return () => clearTimeout(t) } }, [sheet])

  if (!sheet) return (
    <div className="page print-home">
      <header className="page-head"><h1>Print Studio</h1></header>
      <p className="lede">Clean pages that go easy on ink. Print them, or choose Save as PDF in the print window</p>
      <div className="sheet-cards">
        {SHEETS.map((x) => (
          <div className="sheet-card" key={x.id}>
            <button className="sheet-card-main" onClick={() => setSheet(x.id)}><Art kind={x.art} /><span><strong>{x.name}</strong><span>{x.blurb}</span></span></button>
            <button className="btn small" onClick={() => { autoPrint = true; setSheet(x.id) }} aria-label={`Print ${x.name} now`}><Icon name="print" size={18} /> Print now</button>
          </div>
        ))}
      </div>
    </div>
  )

  const kids = o.kid === 'all' ? s.kids : s.kids.filter((k) => k.id === o.kid)
  const oneKid = kids[0]
  const g = gradeNum(o.grade); const band = bandFor(g)
  const copyLines = COPYWORK[band]; const copyText = o.copyText.trim() || copyLines[o.copyIdx % copyLines.length]
  const prompts = WRITING_PROMPTS[o.category][band]; const promptText = o.promptText.trim() || prompts[o.promptIdx % prompts.length]
  const practiceName = o.kid === 'all' ? '' : oneKid?.nick
  const def = SHEETS.find((x) => x.id === sheet)
  const KidSelect = ({ allowAll = true }) => (
    <Field label="Child"><select value={o.kid} onChange={(e) => { const k = s.kids.find((x) => x.id === e.target.value); set({ kid: e.target.value, ...(k ? { grade: k.grade } : {}) }) }}>{allowAll && <option value="all">{sheet === 'practice' ? 'Leave the name blank' : 'Every child'}</option>}{s.kids.map((k) => <option key={k.id} value={k.id}>{k.nick}</option>)}</select></Field>
  )

  return (
    <div className="page print-page">
      <div className="print-controls no-print">
        <button className="link-btn back" onClick={() => setSheet(null)}><Icon name="left" size={18} /> All pages</button>
        <h1>{def.name}</h1>
        <div className="opts">
          {sheet === 'clipboard' && (<><KidSelect /><Field label="Day"><input type="date" value={o.date} onChange={(e) => set({ date: e.target.value || today() })} /></Field>
            <div className="quick"><button className="btn small" onClick={() => set({ date: today() })}>Today</button><button className="btn small" onClick={() => set({ date: addDays(o.date, 1) })}>Next day</button></div></>)}
          {sheet === 'fridge' && (<div className="quick wide"><button className="icon-btn" aria-label="Previous week" onClick={() => set({ week: addDays(o.week, -7) })}><Icon name="left" /></button><b>Week of {fmt(o.week, { month: 'long', day: 'numeric' })}</b><button className="icon-btn" aria-label="Next week" onClick={() => set({ week: addDays(o.week, 7) })}><Icon name="right" /></button></div>)}
          {(sheet === 'reading' || sheet === 'trips') && (<>{sheet === 'reading' && <KidSelect />}<label className="switch-row"><input type="checkbox" checked={o.blank} onChange={(e) => set({ blank: e.target.checked })} /> Blank page to fill in by hand</label></>)}
          {sheet === 'summary' && (<><KidSelect />
            <Field label="From"><input type="date" value={o.from} onChange={(e) => set({ from: e.target.value || s.family.yearStart })} /></Field>
            <Field label="To"><input type="date" value={o.to} onChange={(e) => set({ to: e.target.value || today() })} /></Field>
            <label className="switch-row"><input type="checkbox" checked={o.showCalendar} onChange={(e) => set({ showCalendar: e.target.checked })} /> Attendance calendar</label>
            <label className="switch-row"><input type="checkbox" checked={o.showLog} onChange={(e) => set({ showLog: e.target.checked })} /> Daily activity log</label>
            <label className="switch-row"><input type="checkbox" checked={o.showSamples} onChange={(e) => set({ showSamples: e.target.checked })} /> Work sample photos</label></>)}
          {sheet === 'report' && (<><KidSelect />
            <Field label="From"><input type="date" value={o.from} onChange={(e) => set({ from: e.target.value || s.family.yearStart })} /></Field>
            <Field label="To"><input type="date" value={o.to} onChange={(e) => set({ to: e.target.value || today() })} /></Field>
            <p className="hint">Scores come from the Score box on each lesson card</p></>)}
          {sheet === 'lesson' && (<>
            {s.lessons.length === 0 ? <p className="hint">Make a lesson under Lessons first</p> : <Field label="Lesson"><select value={o.lessonId} onChange={(e) => set({ lessonId: e.target.value })}>{s.lessons.map((l) => <option key={l.id} value={l.id}>{l.lesson.title}{l.status === 'draft' ? ' (not approved yet)' : ''}</option>)}</select></Field>}
            <label className="switch-row"><input type="checkbox" checked={o.lessonName} onChange={(e) => set({ lessonName: e.target.checked })} /> Put the nickname on the page</label>
            <label className="switch-row"><input type="checkbox" checked={o.lessonKey} onChange={(e) => set({ lessonKey: e.target.checked })} /> Answer key page</label></>)}
          {sheet === 'practice' && (<>
            <div className="seg" role="radiogroup" aria-label="Kind of practice">{[['math', 'Math drill'], ['copy', 'Copywork'], ['prompt', 'Writing prompt']].map(([id, label]) => <button key={id} role="radio" aria-checked={o.ptype === id} className={o.ptype === id ? 'on' : ''} onClick={() => set({ ptype: id })}>{label}</button>)}</div>
            <KidSelect />
            <Field label="Grade"><select value={o.grade} onChange={(e) => set({ grade: e.target.value })}>{GRADES.filter((x) => x !== 'PreK').map((x) => <option key={x} value={x}>{gradeLabel(x)}</option>)}</select></Field>
            {o.ptype === 'math' && (<>
              <Field label="Topic"><select value={o.topic} onChange={(e) => set({ topic: e.target.value })}>{MATH_TOPICS.map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Problems"><select value={o.count} onChange={(e) => set({ count: Number(e.target.value) })}>{[12, 20, 30, 40].map((n) => <option key={n}>{n}</option>)}</select></Field>
              <label className="switch-row"><input type="checkbox" checked={o.answerKey} onChange={(e) => set({ answerKey: e.target.checked })} /> Answer key page</label>
              <button className="btn small" onClick={() => set({ seed: o.seed + 1 })}>New problems</button></>)}
            {o.ptype === 'copy' && (<>
              <Field label="Your own sentence" hint="Leave blank to use a suggested one"><input value={o.copyText} onChange={(e) => set({ copyText: e.target.value })} placeholder={copyLines[o.copyIdx % copyLines.length]} /></Field>
              <Field label="Times to copy"><select value={o.repeats} onChange={(e) => set({ repeats: Number(e.target.value) })}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></Field>
              <label className="switch-row"><input type="checkbox" checked={o.cursive} onChange={(e) => set({ cursive: e.target.checked })} /> Cursive model</label>
              <button className="btn small" onClick={() => set({ copyIdx: o.copyIdx + 1, copyText: '' })}>Another sentence</button></>)}
            {o.ptype === 'prompt' && (<>
              <Field label="Kind of writing"><select value={o.category} onChange={(e) => set({ category: e.target.value, promptIdx: 0 })}>{Object.keys(WRITING_PROMPTS).map((t) => <option key={t}>{t}</option>)}</select></Field>
              <Field label="Your own prompt" hint="Leave blank to use a suggested one"><input value={o.promptText} onChange={(e) => set({ promptText: e.target.value })} /></Field>
              <button className="btn small" onClick={() => set({ promptIdx: o.promptIdx + 1, promptText: '' })}>Another prompt</button></>)}
          </>)}
        </div>
        <button className="btn primary print-go" onClick={() => window.print()}><Icon name="print" /> Print or save as PDF</button>
      </div>

      <div className="preview" ref={wrap}>
        <div className="sheets" style={{ zoom }}>
          {sheet === 'clipboard' && kids.map((k) => <ClipboardSheet key={k.id} s={s} kid={k} date={o.date} />)}
          {sheet === 'fridge' && <FridgeSheet s={s} start={o.week} />}
          {sheet === 'reading' && kids.map((k) => <ReadingLogSheet key={k.id} s={s} kid={k} blank={o.blank} />)}
          {sheet === 'trips' && <FieldTripSheet s={s} blank={o.blank} />}
          {sheet === 'summary' && kids.map((k) => <SummarySheet key={k.id} s={s} kid={k} from={o.from} to={o.to} showLog={o.showLog} showSamples={o.showSamples} showCalendar={o.showCalendar} />)}
          {sheet === 'report' && kids.map((k) => <ReportSheet key={k.id} s={s} kid={k} from={o.from} to={o.to} />)}
          {sheet === 'lesson' && (() => { const rec = s.lessons.find((l) => l.id === o.lessonId); const k = rec && s.kids.find((x) => x.id === rec.kidId); return rec ? <LessonSheet rec={rec} name={o.lessonName ? k?.nick || '' : ''} grade={rec.grade || k?.grade} answerKey={o.lessonKey} /> : null })()}
          {sheet === 'practice' && o.ptype === 'math' && <MathSheet topic={o.topic} grade={g} count={o.count} seed={o.seed} name={practiceName} answerKey={o.answerKey} />}
          {sheet === 'practice' && o.ptype === 'copy' && <CopyworkSheet text={copyText} grade={g} cursive={o.cursive} name={practiceName} repeats={o.repeats} />}
          {sheet === 'practice' && o.ptype === 'prompt' && <PromptSheet prompt={promptText} category={o.category} grade={g} name={practiceName} />}
        </div>
      </div>
    </div>
  )
}
