import { useEffect, useState } from 'react'
import { useStore } from './store.js'
import { Icon, ToastHost } from './ui.jsx'
import Setup from './pages/Setup.jsx'
import Today from './pages/Today.jsx'
import Week from './pages/Week.jsx'
import PrintStudio from './pages/PrintStudio.jsx'
import Portfolio from './pages/Portfolio.jsx'
import More from './pages/More.jsx'
import Lessons from './pages/Lessons.jsx'

const TABS = [
  { id: 'today', label: 'Today', icon: 'today', page: Today },
  { id: 'week', label: 'Week', icon: 'week', page: Week },
  { id: 'lessons', label: 'Lessons', icon: 'lesson', page: Lessons },
  { id: 'print', label: 'Print', icon: 'print', page: PrintStudio },
  { id: 'portfolio', label: 'Portfolio', icon: 'folder', page: Portfolio },
  { id: 'more', label: 'More', icon: 'more', page: More },
]
const routeNow = () => { const h = location.hash.replace('#', ''); return TABS.find((t) => t.id === h) ? h : 'today' }

export default function App() {
  const s = useStore()
  const [route, setRoute] = useState(routeNow)
  useEffect(() => { const on = () => { setRoute(routeNow()); window.scrollTo(0, 0) }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on) }, [])
  if (!s.setupDone) return (<><Setup /><ToastHost /></>)
  const Page = TABS.find((t) => t.id === route).page
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <div className="brand"><img src="./icon.svg" alt="" width="34" height="34" /><span>Homeschool<br />Companion</span></div>
        {TABS.map((t) => (
          <a key={t.id} href={`#${t.id}`} className={route === t.id ? 'on' : ''} aria-current={route === t.id ? 'page' : undefined}><Icon name={t.icon} /><span>{t.label}</span></a>
        ))}
      </nav>
      <main className="main" key={route}><Page /></main>
      <ToastHost />
    </div>
  )
}
