// Twelve avatars: four boys, four girls, four neutral friends. No photos, no real likenesses.
const face = (skin, hair, extra) => ({ skin, hair, extra })
const KIDS = {
  b1: { ...face('#f2c9a0', '#5a3a22'), style: 'short' },
  b2: { ...face('#8d5a3b', '#1e1512'), style: 'curls' },
  b3: { ...face('#e6b48a', '#c9772b'), style: 'spike' },
  b4: { ...face('#c68b5e', '#2b211c'), style: 'part' },
  g1: { ...face('#f4d1b0', '#d9a441'), style: 'pigtails' },
  g2: { ...face('#7a4a2e', '#191210'), style: 'puffs' },
  g3: { ...face('#e9bd97', '#6b3f24'), style: 'long' },
  g4: { ...face('#c98f63', '#221a16'), style: 'bun' },
}
const BG = { b1: '#cfe3ff', b2: '#ffe2a8', b3: '#cdeedd', b4: '#e4d8ff', g1: '#ffd9d2', g2: '#cdeedd', g3: '#cfe3ff', g4: '#ffe2a8', n1: '#ffe2a8', n2: '#e4d8ff', n3: '#cfe3ff', n4: '#cdeedd' }

// Order alternates boy, girl, neutral so the picker reads as balanced.
export const AVATARS = ['b1', 'g1', 'n1', 'b2', 'g2', 'n2', 'b3', 'g3', 'n3', 'b4', 'g4', 'n4']
export const AVATAR_NAMES = { b1: 'Boy with short brown hair', b2: 'Boy with curly black hair', b3: 'Boy with spiky red hair', b4: 'Boy with side part', g1: 'Girl with blonde pigtails', g2: 'Girl with puffs', g3: 'Girl with long brown hair', g4: 'Girl with a bun', n1: 'Fox', n2: 'Owl', n3: 'Robot', n4: 'Turtle' }

function Hair({ style, c }) {
  switch (style) {
    case 'short': return <path d="M11 22c0-9 6-14 13-14s13 5 13 14c-3-5-7-7-13-7s-10 2-13 7z" fill={c} />
    case 'curls': return <g fill={c}>{[[13, 17], [18, 12], [24, 10], [30, 12], [35, 17], [12, 22], [36, 22]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.6" />)}</g>
    case 'spike': return <path d="M11 22l2-10 4 5 2-9 5 7 4-8 3 9 5-5 1 11c-3-4-7-6-13-6s-10 2-13 6z" fill={c} />
    case 'part': return <path d="M11 23c-1-10 5-15 13-15 9 0 14 6 13 15-2-5-5-8-9-9-6 2-12 3-17 9z" fill={c} />
    case 'pigtails': return <g fill={c}><circle cx="8" cy="27" r="5" /><circle cx="40" cy="27" r="5" /><path d="M11 23c0-9 6-15 13-15s13 6 13 15c-3-5-7-8-13-8s-10 3-13 8z" /></g>
    case 'puffs': return <g fill={c}><circle cx="11" cy="13" r="6.5" /><circle cx="37" cy="13" r="6.5" /><path d="M11 23c0-9 6-14 13-14s13 5 13 14c-3-5-7-7-13-7s-10 2-13 7z" /></g>
    case 'long': return <g fill={c}><path d="M9 40V23C9 13 15 7 24 7s15 6 15 16v17h-7V24H16v16z" /></g>
    case 'bun': return <g fill={c}><circle cx="24" cy="7" r="5" /><path d="M11 23c0-9 6-14 13-14s13 5 13 14c-3-5-7-7-13-7s-10 2-13 7z" /></g>
    default: return null
  }
}
function Kid({ id }) {
  const k = KIDS[id]
  return (
    <g>
      {k.style === 'long' && <Hair style="long" c={k.hair} />}
      <circle cx="24" cy="26" r="13" fill={k.skin} />
      {k.style !== 'long' && <Hair style={k.style} c={k.hair} />}
      {k.style === 'long' && <path d="M11 23c0-9 6-14 13-14s13 5 13 14c-3-5-7-7-13-7s-10 2-13 7z" fill={k.hair} />}
      <circle cx="19" cy="27" r="1.7" fill="#17233f" /><circle cx="29" cy="27" r="1.7" fill="#17233f" />
      <path d="M19.5 32c2.6 2.6 6.4 2.6 9 0" fill="none" stroke="#17233f" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  )
}
function Friend({ id }) {
  if (id === 'n1') return (<g><path d="M9 12l9 6h12l9-6-2 15c-1 8-6 13-13 13s-12-5-13-13z" fill="#e8772e" /><path d="M24 40c-4 0-7-3-9-8l9-6 9 6c-2 5-5 8-9 8z" fill="#fff" /><circle cx="18.5" cy="25" r="1.7" fill="#17233f" /><circle cx="29.5" cy="25" r="1.7" fill="#17233f" /><circle cx="24" cy="33" r="2" fill="#17233f" /></g>)
  if (id === 'n2') return (<g><path d="M10 12l6 4h16l6-4v16c0 8-6 13-14 13s-14-5-14-13z" fill="#8a6a4a" /><circle cx="18" cy="24" r="6" fill="#fff" /><circle cx="30" cy="24" r="6" fill="#fff" /><circle cx="18" cy="24" r="2.4" fill="#17233f" /><circle cx="30" cy="24" r="2.4" fill="#17233f" /><path d="M24 28l-3 4h6z" fill="#f5c542" /></g>)
  if (id === 'n3') return (<g><rect x="23" y="6" width="2" height="6" fill="#17233f" /><circle cx="24" cy="6" r="2.5" fill="#d24b3e" /><rect x="10" y="12" width="28" height="26" rx="7" fill="#9fb3d9" /><rect x="14" y="18" width="20" height="10" rx="5" fill="#17233f" /><circle cx="20" cy="23" r="2.2" fill="#7ef0c0" /><circle cx="28" cy="23" r="2.2" fill="#7ef0c0" /><rect x="18" y="31" width="12" height="2.5" rx="1.2" fill="#17233f" /></g>)
  return (<g><ellipse cx="24" cy="29" rx="15" ry="10" fill="#3f9a6c" /><path d="M13 27h22M18 20l-2 16M30 20l2 16M24 19v20" stroke="#2c6e4c" strokeWidth="1.5" fill="none" /><circle cx="24" cy="13" r="7" fill="#8fd18f" /><circle cx="21.500" cy="12" r="1.4" fill="#17233f" /><circle cx="26.500" cy="12" r="1.4" fill="#17233f" /><path d="M21.500 15.500c1.500 1.300 3.500 1.300 5 0" stroke="#17233f" strokeWidth="1.300" fill="none" strokeLinecap="round" /></g>)
}
export function Avatar({ id = 'n1', size = 40, className = '' }) {
  return (
    <svg className={`avatar ${className}`} width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={AVATAR_NAMES[id] || 'Avatar'}>
      <circle className="avatar-bg" cx="24" cy="24" r="24" fill={BG[id] || '#cfe3ff'} />
      <clipPath id={`clip-${id}`}><circle cx="24" cy="24" r="24" /></clipPath>
      <g clipPath={`url(#clip-${id})`}>{id.startsWith('n') ? <Friend id={id} /> : <Kid id={id} />}</g>
    </svg>
  )
}
