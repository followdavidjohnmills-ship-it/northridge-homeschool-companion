import { useEffect, useState } from 'react'
import { BRAND, SUPPORT, TESTING } from './brand.js'
import { sampleFamily } from './sample.js'
import { getState, replaceState, useStore } from './store.js'
import { api, deleteAccount, hasLocalFamily, joinWith, resetWith, signIn, signOut, signUp, stretch, unsaved, useAccount, withPassword } from './sync.js'
import { Field, Icon, Modal, toast } from './ui.jsx'

const EASY = /^(.)\1+$|^(0123|1234|abcd|qwer|pass|letmein|welcome|homeschool)/i
const weak = (pw, email) => (pw.length < 10 ? 'Use at least 10 characters. A few words together works well' : EASY.test(pw) ? 'That one is easy to guess. Try a few unrelated words' : email && pw.toLowerCase().includes(email.split('@')[0].toLowerCase()) && email.split('@')[0].length > 3 ? 'Leave your email out of the password' : null)

function Password({ label = 'Password', value, onChange, fresh = false }) {
  const [show, setShow] = useState(false)
  return (
    <div className="field pw"><label className="field-label" htmlFor={`pw-${label}`}>{label}</label>
      <span><input id={`pw-${label}`} type={show ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} value={value} onChange={(e) => onChange(e.target.value)} /><button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></span>
      {fresh && <span className="hint">At least 10 characters</span>}
    </div>
  )
}
function useWork() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  return { busy, err, setErr, run: async (fn) => { setBusy(true); setErr(''); try { return await fn() } catch (e) { setErr(e.message) } finally { setBusy(false) } } }
}
const Err = ({ children }) => (children ? <p className="form-err" role="alert">{children}</p> : null)

export function RecoveryCode({ code, onDone }) {
  const [ok, setOk] = useState(false)
  return (
    <div className="recovery">
      <h2>Save your recovery code</h2>
      <p>If you ever forget your password, this code gets you back in. Take a picture of it or write it down. We cannot show it again</p>
      <p className="big-code">{code}</p>
      <button className="btn" onClick={() => navigator.clipboard?.writeText(code).then(() => toast('Copied'), () => toast('Copy it by hand'))}>Copy</button>
      <label className="switch-row"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> I saved it somewhere safe</label>
      <button className="btn primary block" disabled={!ok} onClick={onDone}>Continue</button>
    </div>
  )
}

// One panel for every way in. mode: signup, login, forgot, reset, join
export function AuthForms({ mode, setMode, preset = {}, onIn }) {
  const { server } = useAccount()
  const [f, setF] = useState({ email: preset.email || '', pw: '', code: '', adult: false })
  const [sent, setSent] = useState(false)
  const { busy, err, setErr, run } = useWork()
  const set = (p) => { setF((x) => ({ ...x, ...p })); setErr('') }
  const go = (m) => { setErr(''); setSent(false); setMode(m) }
  const email = <Field label="Your email"><input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
  const submit = (fn) => (e) => { e.preventDefault(); run(fn) }
  const localNote = hasLocalFamily() && (mode === 'login' || mode === 'join') && <p className="note-box">This device already has a family on it. Signing in switches to the one in your account and keeps this one as a backup you can download under More</p>
  if (mode === 'signup') return (
    <form onSubmit={submit(async () => { const w = weak(f.pw, f.email); if (w) throw new Error(w); if (!f.adult) throw new Error('Please confirm that you are the parent or guardian'); await signUp(f.email, f.pw); onIn() })}>
      <h2>Make your family account</h2>
      <p className="hint">{hasLocalFamily() ? 'The family on this device moves into your account' : 'One account for the whole family, on every device'}</p>
      {email}<Password value={f.pw} onChange={(pw) => set({ pw })} fresh />
      <label className="switch-row small"><input type="checkbox" checked={f.adult} onChange={(e) => set({ adult: e.target.checked })} /><span>I am a parent or guardian, 18 or older, and I agree to the <a href="./terms.html" target="_blank" rel="noopener">terms</a> and <a href="./privacy.html" target="_blank" rel="noopener">privacy policy</a></span></label>
      <Err>{err}</Err>
      <button className="btn primary block" disabled={busy}>{busy ? 'Making your account' : 'Make my account'}</button>
      <button type="button" className="link-btn" onClick={() => go('login')}>I already have one</button>
    </form>
  )
  if (mode === 'login') return (
    <form onSubmit={submit(async () => { await signIn(f.email, f.pw); onIn() })}>
      <h2>Welcome back</h2>{localNote}{email}<Password value={f.pw} onChange={(pw) => set({ pw })} /><Err>{err}</Err>
      <button className="btn primary block" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
      <div className="form-links"><button type="button" className="link-btn" onClick={() => go('forgot')}>Forgot password</button><button type="button" className="link-btn" onClick={() => go('signup')}>Make an account</button></div>
    </form>
  )
  if (mode === 'forgot') return (
    <div>
      <h2>Get back in</h2>
      {server?.email && (sent ? <p className="note-box">If that email has an account, a link is on its way. It works for one hour. Check your spam folder too</p> : (
        <form onSubmit={submit(async () => { await api('forgot', { email: f.email }); setSent(true) })}>{email}<Err>{err}</Err><button className="btn primary block" disabled={busy || !f.email}>Email me a link</button></form>
      ))}
      {server?.email && <p className="hint or">or</p>}
      <button className={`btn block ${server?.email ? '' : 'primary'}`} onClick={() => go('reset')}>Use my recovery code</button>
      {SUPPORT && <p className="hint">Lost both? Write to {SUPPORT}</p>}
      <button className="link-btn" onClick={() => go('login')}>Back to sign in</button>
    </div>
  )
  if (mode === 'reset') return (
    <form onSubmit={submit(async () => { const w = weak(f.pw, f.email); if (w) throw new Error(w); await resetWith({ email: f.email, token: preset.token, code: preset.token ? undefined : f.code, password: f.pw }); onIn() })}>
      <h2>Pick a new password</h2>
      <p className="hint">Every other device will be signed out</p>
      {email}{!preset.token && <Field label="Recovery code"><input autoCapitalize="characters" autoComplete="off" value={f.code} onChange={(e) => set({ code: e.target.value })} placeholder="ABCD EFGH JKMN PQRS TUVW" /></Field>}
      <Password label="New password" value={f.pw} onChange={(pw) => set({ pw })} fresh /><Err>{err}</Err>
      <button className="btn primary block" disabled={busy}>{busy ? 'Saving' : 'Save and sign in'}</button>
      <button type="button" className="link-btn" onClick={() => go('login')}>Back to sign in</button>
    </form>
  )
  return (
    <form onSubmit={submit(async () => { await joinWith(f.code); onIn() })}>
      <h2>Set up a child's device</h2>
      <p className="hint">On your own device, open More, then Add a child's device. Type the code it shows</p>{localNote}
      <Field label="Code"><input className="code-in" autoCapitalize="characters" autoComplete="off" inputMode="text" maxLength={12} value={f.code} onChange={(e) => set({ code: e.target.value })} placeholder="ABCD EFGH" /></Field><Err>{err}</Err>
      <button className="btn primary block" disabled={busy || !f.code.trim()}>{busy ? 'Connecting' : 'Connect'}</button>
      <button type="button" className="link-btn" onClick={() => go('login')}>I am the parent</button>
    </form>
  )
}

const HILLS = <svg viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true"><path d="M0 420V250L150 150 270 230 430 110 590 230 740 140 880 220 1000 130V420Z" fill="#23486a" /><path d="M0 420V360L240 290 430 300 600 200 720 175 840 70 1000 190V420Z" fill="#fbf8f2" /><path d="M840 70L1000 190V420H770L822 220Z" fill="#c9d5df" /><path d="M0 420V390L230 350 480 372 720 340 1000 380V420Z" fill="#e9e1cf" /></svg>

export function Welcome({ start, preset, onSkip, onIn }) {
  const [mode, setMode] = useState(start || null)
  return (
    <div className="welcome">
      <div className="welcome-art">{HILLS}<svg className="wstar" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2L24 16 38 20 24 24 20 38 16 24 2 20 16 16Z" fill="#f6c66a" /></svg>
        <div className="welcome-top"><img src="./icon.svg" alt="" width="52" height="52" /><b>{BRAND.name}</b></div>
        <h1>Your whole school day, on one page</h1>
        <p>Lessons, chores, books and rewards for every child, with any curriculum</p>
      </div>
      <div className="welcome-card">
        {TESTING && <p className="note-box"><b>Test version</b> Please use made up details. Anything here may be erased</p>}
        {mode ? <AuthForms mode={mode} setMode={setMode} preset={preset} onIn={onIn} /> : <>
          <button className="btn primary block" onClick={() => setMode('signup')}>Make a family account</button>
          <button className="btn block" onClick={() => setMode('login')}>Sign in</button>
          <button className="btn block" onClick={() => setMode('join')}>Set up a child's device</button>
          <div className="form-links"><button className="link-btn" onClick={onSkip}>Use it without an account</button><button className="link-btn" onClick={() => { replaceState(sampleFamily()); location.hash = 'today'; onIn() }}>See a sample family</button></div>
        </>}
        <p className="fine center legal"><a href="./privacy.html" target="_blank" rel="noopener">Privacy</a><a href="./terms.html" target="_blank" rel="noopener">Terms</a>{SUPPORT && <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>}</p>
      </div>
    </div>
  )
}

export function SyncPill() {
  const { me, status } = useAccount()
  if (!me) return null
  const t = { saved: ['Saved', 'ok'], saving: ['Saving', 'go'], offline: ['Offline', 'wait'], error: ['Not saved yet', 'wait'], out: ['Sign in again', 'bad'] }[status]
  return t ? <span className={`sync-pill ${t[1]}`} role="status"><i />{t[0]}</span> : null
}

const NEED = { password: ['Change password', 'Save new password'], recovery: ['Make a new recovery code', 'Make a new code'], delete: ['Delete this account', 'Delete everything'] }
function PasswordModal({ kind, me, onClose }) {
  const [old, setOld] = useState(''), [pw, setPw] = useState(''), [code, setCode] = useState(null)
  const { busy, err, run } = useWork()
  const [title, label] = NEED[kind]
  async function save() {
    if (kind === 'password') { const w = weak(pw, me.email); if (w) throw new Error(w); await withPassword('password', old, { pw: await stretch(me.email, pw) }); toast('Password changed. Other devices were signed out'); onClose() }
    if (kind === 'recovery') setCode((await withPassword('recovery', old)).recovery)
    if (kind === 'delete') { await deleteAccount(old); location.hash = ''; toast('Your account and everything in it is gone'); onClose() }
  }
  return (
    <Modal title={title} onClose={onClose}>
      {code ? <RecoveryCode code={code} onDone={onClose} /> : <form onSubmit={(e) => { e.preventDefault(); run(save) }}>
        {kind === 'delete' && <p>This removes the account, every child, lesson and record, on every device. It cannot be undone. Download a full backup first if you might want it back</p>}
        <Password label="Your password" value={old} onChange={setOld} />{kind === 'password' && <Password label="New password" value={pw} onChange={setPw} fresh />}<Err>{err}</Err>
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className={`btn ${kind === 'delete' ? 'danger' : 'primary'}`} disabled={busy || !old}>{busy ? 'One moment' : label}</button></div>
      </form>}
    </Modal>
  )
}

const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 90 ? 'in the last hour' : m < 60 * 36 ? 'today or yesterday' : `${Math.round(m / 1440)} days ago` }
export function AccountCard() {
  const s = useStore()
  const { server, me, status } = useAccount()
  const [need, setNeed] = useState(null), [auth, setAuth] = useState(null), [devs, setDevs] = useState(null), [join, setJoin] = useState(null), [out, setOut] = useState(false)
  const load = () => api('devices').then((d) => setDevs(d.devices)).catch(() => {})
  useEffect(() => { if (me && !me.out) load() }, [me?.family, me?.out])
  if (!server && !me) return null
  const before = (() => { try { return localStorage.getItem('nhc.before') } catch { return null } })()
  const nick = (id) => s.kids.find((k) => k.id === id)?.nick
  if (!me || me.out) return (
    <section className="card account-card">
      <h2>{me ? 'Sign in again to keep saving' : 'Save this to a family account'}</h2>
      <p className="hint">{me ? 'Your changes are safe on this device and will go up when you sign in' : 'Right now everything is only on this device. An account keeps it safe and puts it on your other devices'}</p>
      <div className="btn-wrap"><button className="btn primary" onClick={() => setAuth(me ? 'login' : 'signup')}>{me ? 'Sign in' : 'Make an account'}</button>{!me && <button className="btn" onClick={() => setAuth('login')}>Sign in</button>}</div>
      {auth && <Modal title="Family account" onClose={() => setAuth(null)}><AuthForms mode={auth} setMode={setAuth} preset={{ email: me?.email }} onIn={() => { setAuth(null); toast('You are signed in') }} /></Modal>}
    </section>
  )
  return (
    <section className="card account-card">
      <header className="acct-head"><h2>Family account</h2><SyncPill /></header>
      <p className="hint">{me.email}</p>
      {status === 'offline' && <p className="note-box">You are offline. Keep going, it all goes up when you are back</p>}
      <span className="field-label">Devices</span>
      <ul className="rec-list">{(devs || []).map((d) => <li key={d.id}><span><strong>{d.name}{d.here ? ', this one' : ''}</strong><span>{d.role === 'kid' ? `Child's device${nick(d.kid) ? ` for ${nick(d.kid)}` : ''}` : 'Parent'}, used {ago(d.seen)}</span></span>{!d.here && <button className="btn small" onClick={async () => { try { await api('devices/remove', { id: d.id }); load() } catch (e) { toast(e.message) } }}>Sign out</button>}</li>)}</ul>
      <button className="btn ghost" onClick={() => setJoin({ kid: s.kids[0]?.id || null })}><Icon name="plus" size={18} /> Add a child's device</button>
      <div className="btn-wrap">
        <button className="btn" onClick={() => setNeed('password')}>Change password</button><button className="btn" onClick={() => setNeed('recovery')}>New recovery code</button>
        <button className="btn" onClick={() => setOut(true)}>Sign out</button><button className="btn danger" onClick={() => setNeed('delete')}>Delete account</button>
      </div>
      {before && <p className="hint">A family from before you signed in is kept on this device <button className="link-btn" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'nhc', v: 1, state: JSON.parse(before), photos: {} })], { type: 'application/json' })); a.download = 'family-before-sign-in.json'; a.click() }}>Download it</button></p>}
      {need && <PasswordModal kind={need} me={me} onClose={() => setNeed(null)} />}
      {join && <Modal title="Add a child's device" onClose={() => { setJoin(null); load() }}>
        {join.code ? <><p>On the child's device, open <b>{location.host}</b>, tap Set up a child's device and type this code</p><p className="big-code">{join.code}</p><p className="hint">It works once, for 10 minutes</p></> : <>
          <p className="hint">A child's device can check things off but cannot change the plan, spend coins or see your account</p>
          <Field label="Whose device is it"><select value={join.kid || ''} onChange={(e) => setJoin({ kid: e.target.value || null })}>{s.kids.map((k) => <option key={k.id} value={k.id}>{k.nick}</option>)}<option value="">All the kids share it</option></select></Field>
          <button className="btn primary block" onClick={async () => { try { setJoin({ ...join, code: (await api('code', { kid: join.kid })).code }) } catch (e) { toast(e.message) } }}>Get a code</button></>}
      </Modal>}
      {out && <Modal title="Sign out of this device" onClose={() => setOut(false)}>
        <p>{unsaved() ? 'Some changes have not reached your account yet and will be lost. Connect to the internet first if you can' : 'Everything is saved in your account. This device will forget it until you sign in again'}</p>
        <div className="modal-actions"><button className="btn" onClick={() => setOut(false)}>Stay signed in</button><button className={`btn ${unsaved() ? 'danger' : 'primary'}`} onClick={async () => { await signOut(); location.hash = '' }}>Sign out</button></div>
      </Modal>}
    </section>
  )
}
