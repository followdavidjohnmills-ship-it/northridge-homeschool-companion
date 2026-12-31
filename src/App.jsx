import { useEffect, useState } from 'react'
import { blankState, replaceState, useStore } from './store.js'
import { RecoveryCode, SyncPill, Welcome } from './Account.jsx'
import { BRAND, OWN } from './brand.js'
import { pinHash, setKidMode, useKidMode } from './kidmode.js'
import { connected } from './lessons/api.js'
import { codeSaved, signOut, startAccount, useAccount } from './sync.js'
import Family from './pages/Family.jsx'
import Staff from './pages/Staff.jsx'
import { Icon, Modal, ToastHost, toast } from './ui.jsx'
import Setup from './pages/Setup.jsx'
import Planner from './pages/Planner.jsx'
import Books from './pages/Books.jsx'
import PrintStudio from './pages/PrintStudio.jsx'
import Portfolio from './pages/Portfolio.jsx'
import More from './pages/More.jsx'
import Lessons from './pages/Lessons.jsx'
import Rewards from './pages/Rewards.jsx'
import FreeTests from './pages/FreeTests.jsx'

// Make a Lesson needs its own server. The standalone app hides it until that is switched on.
const LESSONS = !OWN || connected()
const TABS = [
  { id: 'today', label: 'Today', icon: 'today', page: Planner },
  { id: 'week', label: 'Week', icon: 'week', page: Planner, menu: false, under: 'today' },
  { id: 'family', label: 'Family', icon: 'home', page: Family, menu: !LESSONS },
  { id: 'books', label: 'Books', icon: 'book', page: Books },
  { id: 'rewards', label: 'Rewards', icon: 'star', page: Rewards },
  { id: 'lessons', label: 'Lessons', icon: 'lesson', page: Lessons, menu: LESSONS },
  { id: 'print', label: 'Print', icon: 'print', page: PrintStudio },
  { id: 'portfolio', label: 'Portfolio', icon: 'folder', page: Portfolio },
  { id: 'more', label: 'More', icon: 'more', page: More },
  { id: 'tests', label: 'Free tests', icon: 'test', page: FreeTests, menu: false }, // opened from Rewards and More, so the phone bar stays short
]
const KID_TABS = ['today', 'family', 'books', 'rewards']
const routeNow = () => { const h = location.hash.replace('#', ''); return h === 'staff' || TABS.find((t) => t.id === h && (t.id !== 'lessons' || LESSONS)) ? h : 'today' }
// A reset link looks like #reset=email&t=token. It is read once and taken out of the address bar.
const RESET = (() => { const m = location.hash.match(/^#reset=([^&]+)&t=([0-9a-f]+)$/); if (!m) return null; history.replaceState(null, '', location.pathname); return { email: decodeURIComponent(m[1]), token: m[2] } })()

function LeaveKids({ s, kid }) {
  const [open, setOpen] = useState(false), [pin, setPin] = useState(''), [tries, setTries] = useState(0)
  async function go(e) {
    e.preventDefault()
    if (s.family.pin && await pinHash(pin) !== s.family.pin) { setPin(''); setTries(tries + 1); if (tries >= 4) { setOpen(false); setTries(0) } return toast('That is not the PIN') }
    setOpen(false); setPin('')
    if (kid.device) { await signOut(); location.hash = '' } else setKidMode(null)
  }
  return (<><button className="btn small leave-kids" onClick={() => setOpen(true)}><Icon name="lock" size={16} /> Parent</button>
    {open && <Modal title="For parents" onClose={() => setOpen(false)}><form onSubmit={go}><p>{kid.device ? 'This signs the device out of your family' : 'Type your PIN to get back to the full app'}</p>{s.family.pin && <input className="code-in" type="password" inputMode="numeric" autoComplete="off" aria-label="PIN" maxLength={4} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />}<div className="modal-actions"><button className="btn primary" disabled={!!s.family.pin && pin.length !== 4}>{kid.device ? 'Sign out' : 'Open'}</button></div></form></Modal>}</>)
}

export default function App() {
  const s = useStore()
  const [route, setRoute] = useState(routeNow)
  useEffect(() => { const on = () => { setRoute(routeNow()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on) }, [])
  const acct = useAccount()
  const kid = useKidMode()
  const [skip, setSkip] = useState(false)
  const [reset, setReset] = useState(RESET)
  useEffect(() => { startAccount() }, [])
  if (route === 'staff') return (<><Staff /><ToastHost /></>)
  if (acct.newCode) return (<><div className="welcome"><div className="welcome-card alone"><RecoveryCode code={acct.newCode} onDone={() => { setReset(null); codeSaved() }} /></div></div><ToastHost /></>)
  if (reset) return (<><Welcome start="reset" preset={reset} onIn={() => setReset(null)} /><ToastHost /></>)
  if (!s.setupDone && kid.device) return (<><div className="welcome"><div className="welcome-card"><h2>Almost there</h2><p>Finish setting up your family on the parent's device and this one will fill in by itself</p><LeaveKids s={s} kid={kid} /></div></div><ToastHost /></>)
  if (!s.setupDone && !skip && !acct.me) { // the first screen: accounts when there is a server, setup when there is not
    if (acct.server === null && OWN) return <div className="welcome" aria-busy="true" />
    if (acct.server) return (<><Welcome onSkip={() => setSkip(true)} onIn={() => {}} /><ToastHost /></>)
  }
  if (!s.setupDone) return (<><Setup /><ToastHost /></>)
  const tab = TABS.find((t) => t.id === (kid.on && !KID_TABS.includes(route) ? 'today' : route))
  const Page = tab.page
  const on = tab.under || tab.id
  return (
    <div className={`shell ${kid.on ? 'kids' : ''}`}>
      <nav className="nav" aria-label="Main">
        <div className="brand"><img src="./icon.svg" alt="" width="34" height="34" /><span>{BRAND.top}<small>{BRAND.bottom}</small></span></div>
        {TABS.filter((t) => (kid.on ? KID_TABS.includes(t.id) : t.menu !== false)).map((t) => (
          <a key={t.id} href={`#${t.id}`} className={on === t.id ? 'on' : ''} aria-current={on === t.id ? 'page' : undefined}><Icon name={t.icon} /><span>{t.label}</span></a>
        ))}
        <div className="nav-foot"><SyncPill /></div>
      </nav>
      <main className="main" key={route}>{kid.on && <div className="kid-bar"><b>Kids mode</b><LeaveKids s={s} kid={kid} /></div>}{acct.status === 'out' && !kid.on && <div className="sample-bar"><span><b>You are signed out</b> Your changes are safe here</span><a className="btn small" href="#more">Sign in</a></div>}{!kid.on && s.family.sample && <div className="sample-bar"><span><b>Sample family</b> Tap around, nothing here is real</span><button className="btn small" onClick={() => { replaceState(blankState()); location.hash = '' }}>Start my own</button></div>}<Page route={route} /></main>
      <ToastHost />
    </div>
  )
}
