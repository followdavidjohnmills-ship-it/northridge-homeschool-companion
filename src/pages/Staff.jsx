import { useEffect, useState } from 'react'
import { BRAND } from '../brand.js'
import { api } from '../sync.js'
import { Field, Modal, toast } from '../ui.jsx'

// Staff page at #staff, opened with the ADMIN_KEY. Emails and dates only. Each tab fits one screen.
const day = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
export default function Staff() {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem('staff') || '' } catch { return '' } })
  const [typed, setTyped] = useState(''), [tab, setTab] = useState('dash'), [stats, setStats] = useState(null), [err, setErr] = useState('')
  const [q, setQ] = useState(''), [page, setPage] = useState(0), [list, setList] = useState(null), [open, setOpen] = useState(null), [link, setLink] = useState(null), [sure, setSure] = useState(false)
  const call = (p, b) => api(`admin/${p}`, b, { 'x-admin-key': key || typed })
  const fail = (e) => { if (e.status === 401) { setKey(''); try { sessionStorage.removeItem('staff') } catch { /* none */ } } setErr(e.message) }
  const load = () => call('list', { q, page }).then(setList).catch(fail)
  useEffect(() => { if (key) call('stats').then(setStats).catch(fail) }, [key, tab])
  useEffect(() => { if (!key || tab !== 'accounts') return; const t = setTimeout(load, 250); return () => clearTimeout(t) }, [key, tab, q, page])
  if (!key) return (
    <div className="staff in"><form className="welcome-card" onSubmit={async (e) => { e.preventDefault(); try { await call('stats'); try { sessionStorage.setItem('staff', typed) } catch { /* none */ } setKey(typed); setErr('') } catch (x) { setErr(x.message) } }}>
      <h2>Staff</h2><Field label="Staff key"><input type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>{err && <p className="form-err" role="alert">{err}</p>}<button className="btn primary block">Open</button></form></div>
  )
  const act = async (p) => { try { const r = await call(p, { email: open.email }); if (r.link) return setLink(r.link); toast('Done'); setOpen(null); setSure(false); load() } catch (e) { toast(e.message) } }
  return (
    <div className="staff">
      <header><img src="./icon.svg" alt="" width="36" height="36" /><b>{BRAND.name} staff</b><div className="views"><button className={tab === 'dash' ? 'on' : ''} onClick={() => setTab('dash')}>Dashboard</button><button className={tab === 'accounts' ? 'on' : ''} onClick={() => setTab('accounts')}>Accounts</button></div><button className="btn small" onClick={() => { try { sessionStorage.removeItem('staff') } catch { /* none */ } setKey(''); setTyped('') }}>Close</button></header>
      {tab === 'dash' && stats && <div className="staff-nums">{[['Families', stats.total], ['New this week', stats.newWeek], ['Used it this week', stats.week], ['Used it today', stats.today], ['Turned off', stats.disabled]].map(([l, n]) => <div key={l}><b>{n}</b><span>{l}</span></div>)}</div>}
      {tab === 'accounts' && <div className="staff-list">
        <input type="search" aria-label="Find an email" placeholder="Find an email" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
        <table><thead><tr><th>Email</th><th>Joined</th><th>Last used</th><th>Status</th></tr></thead><tbody>{(list?.rows || []).map((r) => <tr key={r.email}><td><button className="link-btn" onClick={() => { setOpen(r); setLink(null); setSure(false) }}>{r.email}</button></td><td>{day(r.created)}</td><td>{day(r.seen)}</td><td>{r.disabled ? 'Off' : 'On'}</td></tr>)}</tbody></table>
        {list && !list.rows.length && <p className="hint">No accounts found</p>}
        <div className="btn-wrap"><button className="btn small" disabled={!page} onClick={() => setPage(page - 1)}>Newer</button><button className="btn small" disabled={!list?.more} onClick={() => setPage(page + 1)}>Older</button></div>
      </div>}
      {open && <Modal title={open.email} onClose={() => setOpen(null)}>
        {link ? <><p>Send this link to the parent. It works once, for one day. Make sure you are talking to the owner of that email</p><p className="copy-link">{link}</p><button className="btn primary" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('Copied'), () => {})}>Copy link</button></> : <div className="who-list">
          <button className="btn" onClick={() => act('reset')}>Make a password reset link</button>
          <button className="btn" onClick={() => act(open.disabled ? 'enable' : 'disable')}>{open.disabled ? 'Turn the account back on' : 'Turn the account off'}</button>
          <button className="btn danger" onClick={() => (sure ? act('delete') : setSure(true))}>{sure ? 'Tap again to delete everything in it' : 'Delete the account'}</button></div>}
      </Modal>}
    </div>
  )
}
