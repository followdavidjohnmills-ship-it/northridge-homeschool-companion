import { Avatar } from '../avatars.jsx'
import { adLink } from '../ads.jsx'
import { update, useStore } from '../store.js'
import { toast } from '../ui.jsx'

// Paige's free placement test lives at paigelearning.app/placement. The link carries only where it was
// tapped. Results come back by hand: the parent picks the grade from Paige's report.
const SUBJECTS = ['Math', 'English', 'Science', 'Algebra', 'Geometry']
const LEVELS = ['3', '4', '5', '6', '7', '8']

export default function FreeTests() {
  const s = useStore()
  const save = (kidId, subject, grade) => {
    update((d) => { const k = d.kids.find((x) => x.id === kidId); k.placement = { ...k.placement, [subject]: grade } })
    toast('Result saved')
  }
  return (
    <div className="page tests-page">
      <section className="paige-hero">
        <img src="./paige.jpg" alt="Paige" width="190" height="190" />
        <div>
          <h1>Free tests with Paige</h1>
          <p>Find the right grade in Math, English, Science, Algebra and Geometry, for grades 3 to 8</p>
          <ul><li>About 15 minutes a subject</li><li>Every question can be read aloud</li><li>A printable report of what to work on next</li></ul>
          <a className="btn primary" href={adLink('paige', 'free-tests')} target="_blank" rel="noopener noreferrer">Start a free test</a>
          <p className="hint">Opens Paige, where a grown up enters an email and mobile number so the report can be sent. Your child's name is never asked for</p>
        </div>
      </section>
      {s.kids.length > 0 && <h2>Save what you find out</h2>}
      <div className="reward-kids">
        {s.kids.map((k) => (
          <section key={k.id} className="card">
            <header className="reward-head"><Avatar id={k.avatar} size={40} /><h2>{k.nick}</h2></header>
            {SUBJECTS.map((x) => (
              <label key={x} className="place-row"><span>{x}</span>
                <select value={k.placement?.[x] || ''} onChange={(e) => save(k.id, x, e.target.value)}><option value="">Not tested</option>{LEVELS.map((g) => <option key={g} value={g}>Grade {g}</option>)}</select>
              </label>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
