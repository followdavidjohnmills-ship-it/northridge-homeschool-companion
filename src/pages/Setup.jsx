import { useState } from 'react'
import { GRADES, RHYTHMS, SUBJECT_IDEAS, gradeLabel } from '../data.js'
import { AVATARS, AVATAR_NAMES, Avatar } from '../avatars.jsx'
import { TINTS, addSubject, rebuildAll, today, uid, update } from '../store.js'
import { BRAND } from '../brand.js'
import { useAccount } from '../sync.js'
import { sampleFamily } from '../sample.js'
import { replaceState } from '../store.js'
import { CurriculumList, LessonPlanFields } from '../SubjectEditor.jsx'
import { Icon, Modal } from '../ui.jsx'

const STEPS = ['Rhythm', 'Kids', 'Subjects']

export function AvatarPicker({ value, onChange }) {
  return (
    <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
      {AVATARS.map((a) => (
        <button type="button" key={a} role="radio" aria-checked={value === a} aria-label={AVATAR_NAMES[a]} className={value === a ? 'on' : ''} onClick={() => onChange(a)}><Avatar id={a} size={44} /></button>
      ))}
    </div>
  )
}

export function KidFields({ kid, onChange }) {
  return (
    <>
      <div className="row">
        <label className="field grow"><span className="field-label">Nickname</span>
          <input value={kid.nick} maxLength={16} onChange={(e) => onChange({ ...kid, nick: e.target.value })} placeholder="Bug, Scout, Peanut" autoComplete="off" />
        </label>
        <label className="field"><span className="field-label">Grade</span>
          <select value={kid.grade} onChange={(e) => onChange({ ...kid, grade: e.target.value })}>{GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)}</option>)}</select>
        </label>
      </div>
      <AvatarPicker value={kid.avatar} onChange={(avatar) => onChange({ ...kid, avatar })} />
      <span className="field-label">Card color</span>
      <div className="tints" role="radiogroup" aria-label="Card color">{TINTS.map((t) => <button type="button" key={t.id} role="radio" aria-checked={kid.tint === t.id} aria-label={t.name} className={kid.tint === t.id ? 'on' : ''} style={{ background: t.bg, color: t.deep }} onClick={() => onChange({ ...kid, tint: t.id })} />)}</div>
    </>
  )
}

export default function Setup() {
  const { me } = useAccount()
  const [step, setStep] = useState(0)
  const [rhythm, setRhythm] = useState('structured')
  const [coopDay, setCoopDay] = useState(3)
  const [kids, setKids] = useState([{ id: uid(), nick: '', avatar: 'b1', grade: '3', tint: 'sky' }])
  const [picks, setPicks] = useState([{ name: 'Math', kind: 'core', curriculum: '', plan: { type: 'open' } }, { name: 'Language Arts', kind: 'core', curriculum: '', plan: { type: 'open' } }, { name: 'Reading', kind: 'core', curriculum: '', plan: { type: 'open' } }])
  const [custom, setCustom] = useState('')
  const [planFor, setPlanFor] = useState(null)
  const R = RHYTHMS.find((r) => r.id === rhythm)
  const namedKids = kids.filter((k) => k.nick.trim())
  const canNext = step === 0 || (step === 1 && namedKids.length > 0) || (step === 2 && picks.length > 0)

  const togglePick = (idea) => setPicks((p) => p.find((x) => x.name === idea.name) ? p.filter((x) => x.name !== idea.name) : [...p, { ...idea, curriculum: '', plan: { type: 'open' } }])
  const patchPick = (name, patch) => setPicks((p) => p.map((x) => (x.name === name ? { ...x, ...patch } : x)))
  function addCustom() { const n = custom.trim(); if (!n || picks.find((p) => p.name.toLowerCase() === n.toLowerCase())) return; setPicks((p) => [...p, { name: n, kind: 'extra', curriculum: '', plan: { type: 'open' } }]); setCustom('') }

  function finish() {
    update((s) => {
      s.family.rhythm = rhythm
      s.family.schoolDays = R.days
      s.family.coopDay = R.coop ? coopDay : null
      s.kids = namedKids.map((k) => ({ ...k, nick: k.nick.trim() }))
      s.kids.forEach((k) => {
        let extras = 0, alts = 0
        picks.forEach((p) => {
          const plan = p.plan.type === 'open' && p.curriculum.trim() ? { type: 'numbered', start: 1, label: 'Lesson' } : structuredClone(p.plan)
          const sub = addSubject(s, { kidId: k.id, name: p.name, curriculum: p.curriculum.trim(), kind: p.kind, plan })
          // spread part time subjects across the week instead of piling them on Monday
          if (sub.mode === 'fixed' && p.kind !== 'core') {
            const days = s.family.schoolDays.filter((d) => d !== s.family.coopDay)
            sub.days = p.kind === 'alt' ? days.filter((_, i) => i % 2 === alts % 2) : [days[(extras + 1) % days.length]]
            if (p.kind === 'alt') alts++; else extras++
          }
        })
        if (R.coop) addSubject(s, { kidId: k.id, name: 'Co-op classes', kind: 'core', days: [coopDay], mode: 'fixed', plan: { type: 'open' } })
      })
      s.items = []
      rebuildAll(s, today())
      s.setupDone = true
    })
    location.hash = 'today'
  }

  return (
    <div className="setup">
      <header className="marble">
        <div className="label-plate">
          {BRAND.cards && <p className="plate-kicker">Northridge</p>}
          <h1>Homeschool Companion</h1>
          <p>Works with any curriculum and any style of homeschool</p>
          {!me && <button className="btn small" onClick={() => { replaceState(sampleFamily()); location.hash = 'today' }}>Look around with a sample family</button>}
        </div>
      </header>
      <div className="setup-body">
        <ol className="steps" aria-label="Setup progress">
          {STEPS.map((n, i) => <li key={n} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}><span>{i + 1}</span>{n}</li>)}
        </ol>

        {step === 0 && (
          <section className="step-pane">
            <h2>What does your week look like</h2>
            <p className="lede">Pick the closest fit. You can change anything later</p>
            <div className="rhythm-list" role="radiogroup" aria-label="Family rhythm">
              {RHYTHMS.map((r) => (
                <button type="button" key={r.id} role="radio" aria-checked={rhythm === r.id} className={`rhythm ${rhythm === r.id ? 'on' : ''}`} onClick={() => setRhythm(r.id)}>
                  <span className="rhythm-week" aria-hidden="true">{[1, 2, 3, 4, 5].map((d) => <i key={d} className={!r.days.includes(d) ? 'off' : r.coop && d === coopDay ? 'coop' : r.loop && d % 2 === 0 ? 'loop' : ''} />)}</span>
                  <strong>{r.name}</strong><span>{r.blurb}</span>
                </button>
              ))}
            </div>
            {R.coop && (
              <label className="field"><span className="field-label">Which day is co-op</span>
                <select value={coopDay} onChange={(e) => setCoopDay(Number(e.target.value))}>{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
              </label>
            )}
          </section>
        )}

        {step === 1 && (
          <section className="step-pane">
            <h2>Who is learning at home</h2>
            <p className="lede">Nicknames and avatars only. No real names, birthdays or photos of children are ever asked for</p>
            {kids.map((k, i) => (
              <div className="kid-card" key={k.id}>
                <div className="kid-card-head"><Avatar id={k.avatar} size={52} /><strong>{k.nick.trim() || `Child ${i + 1}`}</strong>
                  {kids.length > 1 && <button className="icon-btn" aria-label="Remove child" onClick={() => setKids((ks) => ks.filter((x) => x.id !== k.id))}><Icon name="trash" /></button>}
                </div>
                <KidFields kid={k} onChange={(nk) => setKids((ks) => ks.map((x) => (x.id === k.id ? nk : x)))} />
              </div>
            ))}
            <button className="btn ghost" onClick={() => setKids((ks) => [...ks, { id: uid(), nick: '', avatar: AVATARS[ks.length % AVATARS.length], grade: '1', tint: TINTS[ks.length % TINTS.length].id }])}><Icon name="plus" size={18} /> Add another child</button>
          </section>
        )}

        {step === 2 && (
          <section className="step-pane">
            <CurriculumList />
            <h2>What are you teaching</h2>
            <p className="lede">Tap the subjects you want. Add a curriculum if you use one, or leave it blank</p>
            <div className="chips">
              {SUBJECT_IDEAS.map((idea) => <button type="button" key={idea.name} aria-pressed={!!picks.find((p) => p.name === idea.name)} className={picks.find((p) => p.name === idea.name) ? 'on' : ''} onClick={() => togglePick(idea)}>{idea.name}</button>)}
            </div>
            <div className="row add-custom">
              <input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCustom()} placeholder="Add your own, like Latin or Robotics" aria-label="Add your own subject" />
              <button className="btn" onClick={addCustom} disabled={!custom.trim()}>Add</button>
            </div>
            <ul className="pick-list">
              {picks.map((p) => (
                <li key={p.name}>
                  <strong>{p.name}</strong>
                  <input list="curricula" value={p.curriculum} onChange={(e) => patchPick(p.name, { curriculum: e.target.value })} placeholder="Curriculum or book (optional)" aria-label={`Curriculum for ${p.name}`} />
                  <button className="btn small" onClick={() => setPlanFor(p.name)}>{p.plan.type === 'list' ? `${p.plan.list.length} lessons` : p.plan.type === 'numbered' ? `From ${p.plan.label} ${p.plan.start}` : 'Lessons'}</button>
                </li>
              ))}
            </ul>
            <p className="hint">{namedKids.length > 1 ? 'Every child starts with these. Fine tune each child under More' : 'Fine tune days and lessons any time under More'}{R.loop ? '. Subjects like Art and Music start in the loop' : ''}</p>
          </section>
        )}

        <div className="setup-nav">
          {step > 0 ? <button className="btn" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 2 ? <button className="btn primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button> : <button className="btn primary" disabled={!canNext} onClick={finish}>Build my week</button>}
        </div>
      </div>
      {planFor && (
        <Modal title={`${planFor} lessons`} onClose={() => setPlanFor(null)}>
          <LessonPlanFields plan={picks.find((p) => p.name === planFor).plan} onChange={(plan) => patchPick(planFor, { plan })} />
          <div className="modal-actions"><button className="btn primary" onClick={() => setPlanFor(null)}>Done</button></div>
        </Modal>
      )}
    </div>
  )
}
