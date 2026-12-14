import { gradeLabel } from '../data.js'
import { PracticeHead } from './Sheets.jsx'
import { iCan } from '../lessons/LessonViews.jsx'

// A made lesson on paper: black line work on white, US Letter, then a separate answer key page for
// the parent. Long lessons flow onto a second page.
const LETTERS = 'ABCD'
const ICONS = {
  learn: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0012 3z',
  together: 'M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 2.2-5 5-5s5 2 5 5M11 20c0-3 2.2-5 5-5s5 2 5 5',
  own: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  activity: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M7 15h10',
  talk: 'M4 5h16v10H9l-5 4z',
  check: 'M4 12l5 5L20 6',
  words: 'M4 5a2 2 0 012-2h5v17H6a2 2 0 00-2 2zM20 5a2 2 0 00-2-2h-5v17h5a2 2 0 012 2z',
}
function H({ icon, children }) {
  return <h2 className="ls-h"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#000" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[icon]} /></svg>{children}</h2>
}
const Lines = ({ n }) => <span className="ls-lines">{Array.from({ length: n }).map((_, i) => <i key={i} />)}</span>

export function LessonSheet({ rec, name = '', grade, answerKey = true }) {
  const x = rec.lesson
  const sub = [x.subject, grade ? gradeLabel(grade) : ''].filter(Boolean).join(', ')
  return (
    <>
      <article className="sheet practice lesson-sheet">
        <PracticeHead title={x.title} sub={sub} name={name} />
        <p className="ls-goal"><b>Goal</b> {iCan(x.goal)}</p>
        <H icon="learn">Learn</H>
        {x.teach.map((p, i) => <p key={i} className="ls-p">{p}</p>)}
        {x.vocab.length > 0 && (<><H icon="words">Words to know</H><table className="ls-vocab"><tbody>{x.vocab.map((v, i) => <tr key={i}><th>{v.word}</th><td>{v.meaning}</td></tr>)}</tbody></table></>)}
        <H icon="together">Try it together</H>
        <ol className="ls-list">{x.guided.map((g, i) => <li key={i}><span>{g.prompt}</span>{g.hint && <em className="ls-hint">Hint: {g.hint}</em>}<Lines n={2} /></li>)}</ol>
        <H icon="own">On your own</H>
        <ol className="ls-list">{x.independent.map((g, i) => <li key={i}><span>{g.prompt}</span><Lines n={3} /></li>)}</ol>
        {x.activity?.title && (<div className="ls-box"><H icon="activity">Activity: {x.activity.title}</H>{x.activity.materials.length > 0 && <p><b>You need</b> {x.activity.materials.join(', ')}</p>}<ol>{x.activity.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>)}
        {x.discussion.length > 0 && (<><H icon="talk">Talk about it</H><ol className="ls-list">{x.discussion.map((d, i) => <li key={i}><span>{d}</span><Lines n={2} /></li>)}</ol></>)}
        <H icon="check">Check</H>
        <ol className="ls-check">{x.check.map((q, i) => <li key={i}><span>{q.question}</span><ul>{q.choices.map((c, j) => <li key={j}><i className="bubble">{LETTERS[j]}</i>{c}</li>)}</ul></li>)}</ol>
        <div className="score-line"><span>Check score <b /> out of {x.check.length}</span></div>
        <div className="ls-feel"><p><b>{iCan(x.goal)}</b></p><p>Color one:</p><div>{['I can do it', 'Almost', 'Not yet'].map((t) => <span key={t}><i />{t}</span>)}</div></div>
        <footer className="sheet-foot">Northridge Homeschool Companion</footer>
      </article>
      {answerKey && (
        <article className="sheet practice lesson-sheet">
          <PracticeHead title={`${x.title} answer key`} sub="For the parent" name="" />
          <h2>Try it together</h2>
          <ol className="ls-key">{x.guided.map((g, i) => <li key={i}>{g.answer}</li>)}</ol>
          <h2>On your own</h2>
          <ol className="ls-key">{x.independent.map((g, i) => <li key={i}>{g.answer}</li>)}</ol>
          <h2>Check</h2>
          <ol className="ls-key">{x.check.map((q, i) => <li key={i}><b>{LETTERS[q.answer]}</b> {q.choices[q.answer]}{q.explain ? `. ${q.explain.replace(/\.$/, '')}` : ''}</li>)}</ol>
          {x.parentTips.length > 0 && (<><h2>Tips</h2><ul className="ls-key">{x.parentTips.map((t, i) => <li key={i}>{t}</li>)}</ul></>)}
          <footer className="sheet-foot">Northridge Homeschool Companion</footer>
        </article>
      )}
    </>
  )
}
