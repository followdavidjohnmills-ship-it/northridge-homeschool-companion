import { useEffect, useState } from 'react'
import { Avatar } from '../avatars.jsx'
import { FEELINGS, finishLesson, rateLesson, useStore } from '../store.js'
import { Icon } from '../ui.jsx'

const L = 'ABCD'
// Goals are "I can" statements. Lessons made before Dec 14 said "You will", so those read the same way.
export const iCan = (g) => { const t = String(g || '').trim().replace(/\.+$/, ''); if (/^i can\b/i.test(t)) return t.replace(/^i can/i, 'I can'); const m = /^(?:you will(?: be able to)?|students? will(?: be able to)?|we will)\s+(.*)$/i.exec(t); return m ? `I can ${m[1]}` : t }

// The whole lesson as the parent sees it, answers included.
export function LessonDoc({ lesson, showKey = true }) {
  const x = lesson
  return (
    <div className="lesson-doc">
      <p className="ld-goal"><b>Goal</b> {iCan(x.goal)}</p>
      <section><h3>Teach</h3>{x.teach.map((p, i) => <p key={i}>{p}</p>)}</section>
      {x.vocab.length > 0 && <section><h3>Words to know</h3><dl className="ld-vocab">{x.vocab.map((v, i) => <div key={i}><dt>{v.word}</dt><dd>{v.meaning}</dd></div>)}</dl></section>}
      <section><h3>Guided practice</h3><ol>{x.guided.map((g, i) => <li key={i}>{g.prompt}{g.hint && <span className="ld-hint">Hint: {g.hint}</span>}{showKey && <span className="ld-ans">Answer: {g.answer}</span>}</li>)}</ol></section>
      <section><h3>On your own</h3><ol>{x.independent.map((g, i) => <li key={i}>{g.prompt}{showKey && <span className="ld-ans">Answer: {g.answer}</span>}</li>)}</ol></section>
      {x.activity?.title && <section><h3>Activity: {x.activity.title}</h3>{x.activity.materials.length > 0 && <p className="ld-mat"><b>You need</b> {x.activity.materials.join(', ')}</p>}<ol>{x.activity.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></section>}
      {x.discussion.length > 0 && <section><h3>Talk about it</h3><ul>{x.discussion.map((d, i) => <li key={i}>{d}</li>)}</ul></section>}
      <section><h3>Check</h3><ol>{x.check.map((q, i) => <li key={i}>{q.question}<ul className="ld-choices">{q.choices.map((c, j) => <li key={j} className={showKey && j === q.answer ? 'right' : ''}>{L[j]}. {c}{showKey && j === q.answer && <b> ✓</b>}</li>)}</ul>{showKey && q.explain && <span className="ld-ans">{q.explain}</span>}</li>)}</ol></section>
      {showKey && x.parentTips.length > 0 && <section className="ld-tips"><h3>Tips for you</h3><ul>{x.parentTips.map((t, i) => <li key={i}>{t}</li>)}</ul></section>}
    </div>
  )
}

// The child's view: learn, practice, then the check. No answer key for the on-your-own work.
export function LessonPlayer({ rec, kid, itemId, onClose }) {
  const x = rec.lesson
  const steps = ['learn', 'together', 'own', ...(x.activity?.title || x.discussion.length ? ['more'] : []), 'check']
  const [step, setStep] = useState(0)
  const [shown, setShown] = useState({})
  const [picks, setPicks] = useState([])
  const [q, setQ] = useState(0)
  const [done, setDone] = useState(false)
  const [doneItem, setDoneItem] = useState(null)
  const [feel, setFeel] = useState(null)
  const at = steps[step]
  const right = picks.filter((p, i) => p === x.check[i]?.answer).length
  useEffect(() => { document.body.classList.add('no-scroll'); return () => document.body.classList.remove('no-scroll') }, [])
  function finish() { setDoneItem(finishLesson({ itemId, lessonId: rec.id, kidId: kid.id, right, total: x.check.length, answers: picks })); setDone(true) }
  const rate = (f) => { setFeel(f); rateLesson(doneItem, f) }
  const title = { learn: 'Learn', together: 'Try it together', own: 'Your turn', more: x.activity?.title ? 'Activity' : 'Talk about it', check: 'Check' }
  return (
    <div className="player" role="dialog" aria-modal="true" aria-label={x.title}>
      <header className="player-head">
        <Avatar id={kid.avatar} size={44} />
        <div><small>{kid.nick}'s lesson</small><h2>{x.title}</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close the lesson"><Icon name="x" /></button>
      </header>
      {!done && <ol className="player-steps" aria-label="Lesson steps">{steps.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'past' : ''}>{title[s]}</li>)}</ol>}
      <div className="player-body">
        {done ? (
          <div className="player-done" role="status">
            <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M14 25l7 7 14-16" /></svg>
            <h3>Lesson done</h3>
            <p className="big-score">{right} of {x.check.length} right on the check</p>
            <p>{right === x.check.length ? 'Every one right. Great work' : right >= x.check.length / 2 ? 'Nice work. Look over the ones you missed with your grown-up' : 'Good effort. Go over it again with your grown-up'}</p>
            <div className="feel">
              <p className="feel-goal">{iCan(x.goal)}</p>
              <p className="feel-q">How do you feel about it?</p>
              <div className="feel-btns" role="radiogroup" aria-label="How do you feel about it">{Object.entries(FEELINGS).map(([k, label]) => <button key={k} role="radio" aria-checked={feel === k} className={`feel-btn ${k} ${feel === k ? 'on' : ''}`} onClick={() => rate(k)}><i aria-hidden="true" />{label}</button>)}</div>
            </div>
            <button className="btn primary" disabled={!feel} onClick={onClose}>Finish</button>
          </div>
        ) : at === 'learn' ? (
          <div><p className="ld-goal"><b>Goal</b> {iCan(x.goal)}</p>{x.teach.map((p, i) => <p key={i} className="player-p">{p}</p>)}
            {x.vocab.length > 0 && <dl className="ld-vocab">{x.vocab.map((v, i) => <div key={i}><dt>{v.word}</dt><dd>{v.meaning}</dd></div>)}</dl>}</div>
        ) : at === 'together' ? (
          <ol className="player-list">{x.guided.map((g, i) => (
            <li key={i}><p>{g.prompt}</p>
              <div className="reveal">{g.hint && <button className="btn small" aria-expanded={!!shown[`h${i}`]} onClick={() => setShown({ ...shown, [`h${i}`]: true })}>Hint</button>}<button className="btn small" aria-expanded={!!shown[`a${i}`]} onClick={() => setShown({ ...shown, [`a${i}`]: true })}>Show the answer</button></div>
              {shown[`h${i}`] && <p className="ld-hint">{g.hint}</p>}{shown[`a${i}`] && <p className="ld-ans">{g.answer}</p>}</li>))}</ol>
        ) : at === 'own' ? (
          <div><p className="hint">Do these on paper or out loud. Your grown-up has the answers</p><ol className="player-list">{x.independent.map((g, i) => <li key={i}><p>{g.prompt}</p></li>)}</ol></div>
        ) : at === 'more' ? (
          <div>{x.activity?.title && <><h3>{x.activity.title}</h3>{x.activity.materials.length > 0 && <p className="ld-mat"><b>You need</b> {x.activity.materials.join(', ')}</p>}<ol className="player-list">{x.activity.steps.map((s, i) => <li key={i}><p>{s}</p></li>)}</ol></>}
            {x.discussion.length > 0 && <><h3>Talk about it</h3><ul className="player-list">{x.discussion.map((d, i) => <li key={i}><p>{d}</p></li>)}</ul></>}</div>
        ) : (
          <CheckQuestion item={x.check[q]} n={q} total={x.check.length} pick={picks[q]} onPick={(c) => setPicks((p) => { const n = [...p]; n[q] = c; return n })} feedback />
        )}
      </div>
      {!done && (
        <footer className="player-foot">
          <button className="btn" disabled={step === 0 && (at !== 'check' || q === 0)} onClick={() => (at === 'check' && q > 0 ? setQ(q - 1) : setStep(step - 1))}><Icon name="left" size={18} /> Back</button>
          {at !== 'check' ? <button className="btn primary" onClick={() => setStep(step + 1)}>Next <Icon name="right" size={18} /></button>
            : q < x.check.length - 1 ? <button className="btn primary" disabled={picks[q] === undefined} onClick={() => setQ(q + 1)}>Next question <Icon name="right" size={18} /></button>
              : <button className="btn primary" disabled={picks[q] === undefined} onClick={finish}>Finish the check</button>}
        </footer>
      )}
    </div>
  )
}

function CheckQuestion({ item, n, total, pick, onPick, feedback = false }) {
  const answered = pick !== undefined
  return (
    <div className="cq">
      <p className="cq-count">Question {n + 1} of {total}</p>
      <h3 className="cq-q">{item.question}</h3>
      <div className="cq-choices" role="radiogroup" aria-label={item.question}>
        {item.choices.map((c, j) => {
          const state = feedback && answered ? (j === item.answer ? 'right' : j === pick ? 'wrong' : '') : pick === j ? 'picked' : ''
          return <button key={j} role="radio" aria-checked={pick === j} className={`cq-choice ${state}`} disabled={feedback && answered} onClick={() => onPick(j)}><b>{L[j]}</b><span>{c}</span></button>
        })}
      </div>
      {feedback && answered && <p className={`cq-feedback ${pick === item.answer ? 'yes' : 'no'}`} role="status">{pick === item.answer ? 'Right! ' : `Not quite. The answer is ${L[item.answer]}. `}{item.explain}</p>}
    </div>
  )
}

// The child takes a quick check. No right or wrong is shown; it is for finding the gap.
export function CheckRunner({ kid, questions, onDone, onClose }) {
  const [q, setQ] = useState(0)
  const [picks, setPicks] = useState([])
  const [over, setOver] = useState(false)
  useEffect(() => { document.body.classList.add('no-scroll'); return () => document.body.classList.remove('no-scroll') }, [])
  return (
    <div className="player" role="dialog" aria-modal="true" aria-label="Quick check">
      <header className="player-head"><Avatar id={kid.avatar} size={44} /><div><small>{kid.nick}'s quick check</small><h2>Show what you know</h2></div><button className="icon-btn" onClick={onClose} aria-label="Stop the check"><Icon name="x" /></button></header>
      <div className="player-body">
        {over ? (
          <div className="player-done" role="status"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M14 25l7 7 14-16" /></svg><h3>All done</h3><p>Hand it back to your grown-up</p><button className="btn primary" onClick={() => onDone(picks)}>I am the grown-up, show the results</button></div>
        ) : (<><p className="hint">Do your best. It is fine to not know some of these</p><CheckQuestion item={questions[q]} n={q} total={questions.length} pick={picks[q]} onPick={(c) => setPicks((p) => { const n = [...p]; n[q] = c; return n })} /></>)}
      </div>
      {!over && <footer className="player-foot">
        <button className="btn" disabled={q === 0} onClick={() => setQ(q - 1)}><Icon name="left" size={18} /> Back</button>
        {q < questions.length - 1 ? <button className="btn primary" disabled={picks[q] === undefined} onClick={() => setQ(q + 1)}>Next <Icon name="right" size={18} /></button> : <button className="btn primary" disabled={picks[q] === undefined} onClick={() => setOver(true)}>Done</button>}
      </footer>}
    </div>
  )
}

// Results of a quick check, by skill, with the weakest skill first.
export function scoreCheck(questions, picks) {
  const by = {}
  questions.forEach((q, i) => { const k = q.skill || 'General'; (by[k] ||= { skill: k, right: 0, total: 0 }); by[k].total++; if (picks[i] === q.answer) by[k].right++ })
  const skills = Object.values(by).sort((a, b) => a.right / a.total - b.right / b.total || b.total - a.total)
  const missed = questions.map((q, i) => ({ q, i })).filter(({ q, i }) => picks[i] !== q.answer).map(({ q, i }) => ({ question: q.question, picked: picks[i] === undefined ? 'no answer' : q.choices[picks[i]], correct: q.choices[q.answer], skill: q.skill }))
  const right = questions.filter((q, i) => picks[i] === q.answer).length
  return { right, total: questions.length, skills, weakest: skills[0]?.skill || '', missed }
}

export function useKid(id) { const s = useStore(); return s.kids.find((k) => k.id === id) }
