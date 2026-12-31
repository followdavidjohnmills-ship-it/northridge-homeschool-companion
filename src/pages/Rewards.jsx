import { useState } from 'react'
import { Avatar } from '../avatars.jsx'
import { DAY_NAMES, LESSON_COINS, choresFor, coinBalance, dayProgress, fmt, setPending, redeem, today, toggleChore, uid, undo, update, useStore } from '../store.js'
import { useKidMode } from '../kidmode.js'
import { Check, DayPicker, Field, Icon, Modal, toast } from '../ui.jsx'

export const Coins = ({ n }) => <span className="coins"><i aria-hidden="true" />{n}<span className="sr"> coins</span></span>

export function ChoreRow({ c, date, kidId }) {
  const s = useStore()
  const child = useKidMode().on
  const wait = !!s.pending[`${date}|chore:${c.id}`]
  function flip() {
    if (date > today()) return toast('Chores can be checked off on the day')
    if (child && c.done && !wait && s.family.approve) return toast('A grown up already said OK to this one')
    toggleChore(c.id, date)
    if (child && s.family.approve && !c.done) setPending(date, { tid: `chore:${c.id}`, kidId, subject: c.title, title: '', coins: c.coins }, true)
    else if (c.done && wait) setPending(date, { tid: `chore:${c.id}` }, false)
  }
  return (
    <div className={`chore ${c.done ? 'done' : ''}`}>
      <Check checked={c.done} onChange={flip} label={c.title} />
      <span>{c.title}{wait && <small>Waiting for an OK</small>}{c.once && c.once < date && !c.done ? <small>From {fmt(c.once, { weekday: 'long' })}</small> : null}</span>
      <Coins n={c.coins} />
    </div>
  )
}

// The Northridge mountain: each child climbs as lessons and chores get done.
const RIDGE = [[9, 86], [24, 71], [42, 75], [62, 47], [73, 40], [86, 17]]
function onRidge(x) {
  let i = 0
  while (i < RIDGE.length - 2 && RIDGE[i + 1][0] < x) i++
  const [a, b] = [RIDGE[i], RIDGE[i + 1]]
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
}
export function Climb({ s, date = today(), title = 'Rewards', kicker = null }) {
  const seen = {}
  const kids = s.kids.map((kid) => {
    const p = dayProgress(s, kid.id, date)
    const at = p.total ? p.done / p.total : 0
    const slot = Math.round(at * 8)
    seen[slot] = (seen[slot] ?? -1) + 1
    const dir = at > 0.8 ? -1 : 1
    const x = Math.max(9, Math.min(86, 9 + 77 * at + dir * seen[slot] * 11))
    return { kid, p, x, y: onRidge(x) }
  })
  const top = kids.filter((k) => k.p.total && k.p.done === k.p.total).length
  const status = top === 0 ? 'Finish the day to reach the top' : top === kids.length ? 'Everyone made it to the top' : `${top} of ${kids.length} at the top`
  return (
    <section className="climb" aria-label="Today's climb">
      <svg viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 210V150L130 96 230 140 380 70 500 130 640 82 760 120 1000 60V210Z" fill="#23486a" />
        <path d="M0 210V188L240 150 420 158 620 98 730 84 860 36 1000 96V210Z" fill="#fbf8f2" />
        <path d="M860 36L1000 96V210H790L842 120Z" fill="#c9d5df" />
      </svg>
      <div className="climb-text">{kicker && <p className="climb-kick">{kicker}{top ? `, ${status}` : ''}</p>}<h1>{title}</h1>{!kicker && <p>{status}</p>}</div>
      <svg className={`summit ${top ? 'lit' : ''}`} viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2L24 16 38 20 24 24 20 38 16 24 2 20 16 16Z" fill="#f6c66a" /></svg>
      {kids.map(({ kid, p, x, y }) => <span key={kid.id} className="climber" style={{ left: `${x}%`, top: `${y}%` }} title={`${kid.nick}, ${p.done} of ${p.total} done`}><Avatar id={kid.avatar} size={46} /></span>)}
    </section>
  )
}

function ChoreModal({ chore, kids, onClose }) {
  const [c, setC] = useState(chore || { kidId: kids[0].id, title: '', coins: 1, days: [0, 1, 2, 3, 4, 5, 6], once: null })
  const set = (patch) => setC((x) => ({ ...x, ...patch }))
  const ok = c.title.trim() && (c.once || c.days.length)
  function save() {
    update((d) => {
      const clean = { ...c, title: c.title.trim() }
      const i = d.chores.findIndex((x) => x.id === c.id)
      if (i >= 0) d.chores[i] = clean
      else d.chores.push({ ...clean, id: uid(), from: today() })
    })
    onClose()
  }
  return (
    <Modal title={chore ? 'Edit chore' : 'Add a chore'} onClose={onClose}>
      <Field label="Chore, routine or errand"><input autoFocus={!chore} maxLength={60} value={c.title} onChange={(e) => set({ title: e.target.value })} placeholder="Feed the dog" /></Field>
      <div className="row">
        <Field label="Who does it"><select value={c.kidId} onChange={(e) => set({ kidId: e.target.value })}>{kids.map((k) => <option key={k.id} value={k.id}>{k.nick}</option>)}</select></Field>
        <Field label="Coins"><input type="number" min="0" max="999" inputMode="numeric" value={c.coins} onChange={(e) => set({ coins: Math.max(0, parseInt(e.target.value, 10) || 0) })} /></Field>
      </div>
      <div className="seg" role="radiogroup" aria-label="How often">
        <button type="button" role="radio" aria-checked={!c.once} className={!c.once ? 'on' : ''} onClick={() => set({ once: null })}>On set days</button>
        <button type="button" role="radio" aria-checked={!!c.once} className={c.once ? 'on' : ''} onClick={() => set({ once: c.once || today() })}>Just once</button>
      </div>
      {c.once ? <Field label="Which day"><input type="date" value={c.once} onChange={(e) => e.target.value && set({ once: e.target.value })} /></Field> : <DayPicker value={c.days} onChange={(days) => set({ days })} />}
      {!c.once && kids.length > 1 && <>
        <label className="switch-row"><input type="checkbox" checked={(c.turns || []).length > 1} onChange={(e) => set({ turns: e.target.checked ? [c.kidId, ...kids.map((k) => k.id).filter((id) => id !== c.kidId)] : null })} /> Take turns, a new child each week</label>
        {(c.turns || []).length > 1 && <div className="chips small">{kids.map((k) => <button type="button" key={k.id} aria-pressed={c.turns.includes(k.id)} className={c.turns.includes(k.id) ? 'on' : ''} onClick={() => { const t = c.turns.includes(k.id) ? c.turns.filter((x) => x !== k.id) : [...c.turns, k.id]; if (t.length > 1) set({ turns: t }) }}>{k.nick}</button>)}</div>}
      </>}
      <Field label="When"><select value={c.part || ''} onChange={(e) => set({ part: e.target.value || null })}><option value="">Any time</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option></select></Field>
      <div className="modal-actions">
        {chore && <button className="btn danger" onClick={() => { update((d) => { d.chores = d.chores.filter((x) => x.id !== c.id) }, { undoable: true }); toast('Chore removed. Coins already earned stay', { label: 'Undo', fn: undo }); onClose() }}>Remove</button>}
        <button className="btn primary" disabled={!ok} onClick={save}>{chore ? 'Save' : 'Add chore'}</button>
      </div>
    </Modal>
  )
}

function RewardModal({ reward, onClose }) {
  const [r, setR] = useState(reward || { title: '', cost: 20 })
  function save() {
    update((d) => {
      const clean = { ...r, title: r.title.trim() }
      const i = d.rewards.findIndex((x) => x.id === r.id)
      if (i >= 0) d.rewards[i] = clean
      else d.rewards.push({ ...clean, id: uid() })
    })
    onClose()
  }
  return (
    <Modal title={reward ? 'Edit reward' : 'Add a reward'} onClose={onClose}>
      <Field label="Reward"><input autoFocus={!reward} maxLength={60} value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} placeholder="Pick the movie" /></Field>
      <Field label="Coins it costs"><input type="number" min="1" max="9999" inputMode="numeric" value={r.cost || ''} onChange={(e) => setR({ ...r, cost: Math.max(0, parseInt(e.target.value, 10) || 0) })} /></Field>
      <div className="modal-actions">
        {reward && <button className="btn danger" onClick={() => { update((d) => { d.rewards = d.rewards.filter((x) => x.id !== r.id) }, { undoable: true }); toast('Reward removed', { label: 'Undo', fn: undo }); onClose() }}>Remove</button>}
        <button className="btn primary" disabled={!r.title.trim() || !r.cost} onClick={save}>{reward ? 'Save' : 'Add reward'}</button>
      </div>
    </Modal>
  )
}

const howOften = (c) => (c.once ? fmt(c.once, { month: 'short', day: 'numeric' }) : c.days.length === 7 ? 'Every day' : c.days.map((d) => DAY_NAMES[d]).join(' '))

export default function Rewards() {
  const s = useStore()
  const kidm = useKidMode()
  const [chore, setChore] = useState(null)
  const [reward, setReward] = useState(null)
  if (!s.kids.length) return (<div className="page"><div className="empty"><h2>Add a child to get started</h2><a className="btn primary" href="#more">Open More</a></div></div>)
  const nick = (id) => s.kids.find((k) => k.id === id)?.nick
  function use(kid, r) {
    if (redeem(kid.id, r.id)) toast(`${kid.nick} used ${r.cost} coins for ${r.title}`, { label: 'Undo', fn: undo })
  }
  return (
    <div className="page rewards">
      <Climb s={s} />
      <div className="reward-kids">
        {s.kids.filter((k) => !kidm.kidId || k.id === kidm.kidId).map((kid) => {
          const have = coinBalance(s, kid.id)
          const list = choresFor(s, kid.id, today())
          const lately = s.spends.filter((x) => x.kidId === kid.id).slice(-3).reverse()
          return (
            <section key={kid.id} className="card" data-kid={kid.id}>
              <header className="reward-head"><Avatar id={kid.avatar} size={44} /><h2>{kid.nick}</h2><Coins n={have} /></header>
              {list.map((c) => <ChoreRow key={c.id} c={c} date={today()} kidId={kid.id} />)}
              {s.rewards.map((r) => (
                <div key={r.id} className="goal">
                  <span><b>{r.title}</b><progress value={Math.max(0, Math.min(have, r.cost))} max={r.cost} aria-label={`${have} of ${r.cost} coins`} /></span>
                  <button className={`btn small ${have >= r.cost ? 'primary' : ''}`} disabled={have < r.cost} onClick={() => (kidm.on ? toast('You have enough. Ask a grown up to cash it in') : use(kid, r))}>{have >= r.cost ? `Use ${r.cost}` : `${r.cost - have} to go`}</button>
                </div>
              ))}
              {!list.length && !s.rewards.length && <p className="hint">Finished lessons earn coins. Add a chore or a reward below</p>}
              {lately.length > 0 && <p className="hint">Lately: {lately.map((x) => `${x.title} on ${fmt(x.date, { month: 'short', day: 'numeric' })}`).join(', ')}</p>}
            </section>
          )
        })}
      </div>
      {!kidm.on && <div className="reward-kids">
        <section className="card">
          <h2>Rewards to work toward</h2>
          <ul className="rec-list">{s.rewards.map((r) => <li key={r.id}><span><strong>{r.title}</strong><span>{r.cost} coins</span></span><button className="btn small" onClick={() => setReward(r)}>Edit</button></li>)}</ul>
          <button className="btn ghost" onClick={() => setReward('new')}><Icon name="plus" size={18} /> Add a reward</button>
          <Field label="Coins for each finished lesson"><select value={s.family.lessonCoins ?? LESSON_COINS} onChange={(e) => update((d) => { d.family.lessonCoins = Number(e.target.value) })}>{[0, 1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n || 'None'}</option>)}</select></Field>
        </section>
        <section className="card">
          <h2>Chores and routines</h2>
          <ul className="rec-list">{s.chores.filter((c) => !c.once || !Object.keys(s.choreLog).some((k) => k.startsWith(c.id + '|'))).map((c) => <li key={c.id}><span><strong>{c.title}</strong><span>{(c.turns || []).length > 1 && !c.once ? `Turns: ${c.turns.map(nick).filter(Boolean).join(', ')}` : nick(c.kidId)}, {howOften(c)}</span></span><button className="btn small" onClick={() => setChore(c)}>Edit</button></li>)}</ul>
          <button className="btn ghost" onClick={() => setChore('new')}><Icon name="plus" size={18} /> Add a chore</button>
        </section>
      </div>}
      {chore && <ChoreModal chore={chore === 'new' ? null : chore} kids={s.kids} onClose={() => setChore(null)} />}
      {reward && <RewardModal reward={reward === 'new' ? null : reward} onClose={() => setReward(null)} />}
    </div>
  )
}
