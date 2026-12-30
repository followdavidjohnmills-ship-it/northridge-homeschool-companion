import { useEffect, useState } from 'react'
import { blankState, replaceState, useStore } from './store.js'
import { Icon, ToastHost } from './ui.jsx'
import Setup from './pages/Setup.jsx'
import Planner from './pages/Planner.jsx'
import Books from './pages/Books.jsx'
import PrintStudio from './pages/PrintStudio.jsx'
import Portfolio from './pages/Portfolio.jsx'
import More from './pages/More.jsx'
import Lessons from './pages/Lessons.jsx'
import Rewards from './pages/Rewards.jsx'
import FreeTests from './pages/FreeTests.jsx'

const TABS = [
  { id: 'today', label: 'Today', icon: 'today', page: Planner },
  { id: 'week', label: 'Week', icon: 'week', page: Planner, menu: false, under: 'today' },
  { id: 'books', label: 'Books', icon: 'book', page: Books },
  { id: 'rewards', label: 'Rewards', icon: 'star', page: Rewards },
  { id: 'lessons', label: 'Lessons', icon: 'lesson', page: Lessons },
  { id: 'print', label: 'Print', icon: 'print', page: PrintStudio },
  { id: 'portfolio', label: 'Portfolio', icon: 'folder', page: Portfolio },
  { id: 'more', label: 'More', icon: 'more', page: More },
  { id: 'tests', label: 'Free tests', icon: 'test', page: FreeTests, menu: false }, // opened from Rewards and More, so the phone bar stays short
]
const routeNow = () => { const h = location.hash.replace('#', ''); return TABS.find((t) => t.id === h) ? h : 'today' }

export default function App() {
  const s = useStore()
  const [route, setRoute] = useState(routeNow)
  useEffect(() => { const on = () => { setRoute(routeNow()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on) }, [])
  if (!s.setupDone) return (<><Setup /><ToastHost /></>)
  const tab = TABS.find((t) => t.id === route)
  const Page = tab.page
  const on = tab.under || route
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand"><img src="./icon.svg" alt="" width="34" height="34" /><span>Northridge<small>Homeschool Companion</small></span></div>
        {TABS.filter((t) => t.menu !== false).map((t) => (
          <a key={t.id} href={`#${t.id}`} className={on === t.id ? 'on' : ''} aria-current={on === t.id ? 'page' : undefined}><Icon name={t.icon} /><span>{t.label}</span></a>
        ))}
      </nav>
      <main className="main" key={route}>{s.family.sample && <div className="sample-bar"><span><b>Sample family</b> Tap around, nothing here is real</span><button className="btn small" onClick={() => { replaceState(blankState()); location.hash = '' }}>Start my own</button></div>}<Page route={route} /></main>
      <ToastHost />
    </div>
  )
}
