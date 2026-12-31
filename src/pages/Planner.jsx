import { useState } from 'react'
import { today, update, useStore } from '../store.js'
import { SyncPill } from '../Account.jsx'
import { BRAND } from '../brand.js'
import { useKidMode } from '../kidmode.js'
import { Icon } from '../ui.jsx'
import Board from './Board.jsx'
import Month from './Month.jsx'
import Day from './Today.jsx'
import Week from './Week.jsx'

// The schedule, four ways: a board to work from, the day by the clock, the week and the month.
const VIEWS = [['board', 'Board', 'board', Board], ['day', 'Day', 'clock', Day], ['week', 'Week', 'week', Week], ['month', 'Month', 'month', Month]]
export default function Planner({ route }) {
  const s = useStore()
  const [date, setDate] = useState(today())
  const saved = VIEWS.some((v) => v[0] === s.family.view) ? s.family.view : 'board'
  const kid = useKidMode().on
  const view = kid ? 'board' : route === 'week' ? 'week' : saved
  const View = VIEWS.find((v) => v[0] === view)[3]
  const show = (v) => { update((d) => { d.family.view = v }); if (route === 'week' && v !== 'week') location.hash = 'today' }
  return (
    <div className="planner">
      <div className="plan-top">
        <img className="nr-mark" src="./icon.svg" alt={BRAND.logoAlt} width="38" height="38" />
        {!kid && <div className="views" role="tablist" aria-label="Schedule view">
          {VIEWS.map(([id, label, icon]) => <button key={id} role="tab" aria-selected={view === id} className={view === id ? 'on' : ''} onClick={() => show(id)}><Icon name={icon} size={17} />{label}</button>)}
        </div>}
        <SyncPill />
      </div>
      <View date={date} setDate={setDate} openDay={(d) => { setDate(d); show('board') }} />
    </div>
  )
}
