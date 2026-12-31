import { update } from './store.js'
import { BRAND } from './brand.js'
import { kidMode } from './kidmode.js'
import { Icon, toast } from './ui.jsx'

// Northridge suggestions: the app is free, so a few quiet cards point parents to Northridge.
// Parent screens only, never on a child's lesson or a printed sheet. The "Show Northridge links"
// switch in More turns them off. Links carry where they were tapped (utm) and nothing about the family.
export const ADS = {
  testing: {
    title: 'End of year testing from Northridge',
    body: 'STAR testing and practice for homeschool families',
    cta: 'See testing',
    url: 'https://northridgelearningshop.com',
    color: '#1f7a5a',
    icon: 'M5 12.5l4.500 4.500L19 7.500M4 4h16v16H4z',
  },
  paige: {
    title: 'Free placement tests from Paige',
    body: 'Find the right grade in Math, English, Science, Algebra and Geometry, for grades 3 to 8',
    cta: 'Get the free test',
    url: 'https://paigelearning.app/placement',
    color: '#2447c6',
    icon: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5M8 7h7M8 11h7',
  },
}

export function adLink(kind, spot) {
  const u = new URL(ADS[kind].url)
  u.searchParams.set('utm_source', 'homeschool-companion')
  u.searchParams.set('utm_medium', 'house-ad')
  u.searchParams.set('utm_campaign', spot)
  return u.toString()
}

export function NorthridgeAd({ s, kind, spot }) {
  if (!BRAND.cards || !s.family.showLinks || kidMode().on) return null
  const ad = ADS[kind]
  return (
    <aside className="nr-ad" style={{ '--ad': ad.color }} aria-label="From Northridge" data-ad={kind} data-spot={spot}>
      <svg className="nr-ad-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ad.icon} /></svg>
      <div className="nr-ad-text">
        <small>From Northridge</small>
        <strong>{ad.title}</strong>
        <span>{ad.body}</span>
      </div>
      <a className="btn small nr-ad-go" href={adLink(kind, spot)} target="_blank" rel="noopener noreferrer">{ad.cta}</a>
      <button className="icon-btn nr-ad-x" aria-label="Hide Northridge suggestions" onClick={() => { update((d) => { d.family.showLinks = false }); toast('Northridge suggestions hidden. Turn them back on in More') }}><Icon name="x" size={16} /></button>
    </aside>
  )
}
