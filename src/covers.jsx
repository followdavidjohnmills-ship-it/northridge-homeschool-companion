import { useEffect, useRef, useState } from 'react'
import { deletePhoto, photoURL, putPhoto, shrink } from './photos.js'
import { uid } from './store.js'
import { toast } from './ui.jsx'

// Original pictures for each subject, drawn for this app. A family can use a photo of its own book instead.
const Hill = ({ c, d }) => <path d={d} fill={c} />
const ART = {
  math: <><rect width="160" height="90" fill="#2457c5" /><g stroke="#5f8af0" strokeWidth="1">{[16, 32, 48, 64, 80, 96, 112, 128, 144].map((x) => <path key={x} d={`M${x} 0V90`} />)}{[15, 30, 45, 60, 75].map((y) => <path key={y} d={`M0 ${y}H160`} />)}</g><path d="M22 74L62 22 102 74Z" fill="#ffc94d" /><path d="M62 22L102 74H62Z" fill="#f0a92c" /><circle cx="114" cy="36" r="21" fill="#ff7d66" /><path d="M114 36V15a21 21 0 0118 31.500Z" fill="#fff" /><path d="M126 66h18M135 57v18" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></>,
  english: <><rect width="160" height="90" fill="#f7b538" /><circle cx="136" cy="16" r="30" fill="#ffd166" /><path d="M14 70L96 14l12 16-82 56-16 2z" fill="#e4572e" /><path d="M96 14l8-6c4-3 9-2 12 2s2 9-2 12l-6 8z" fill="#ffe8d6" /><path d="M14 70l12 16-16 2z" fill="#3a2417" /><path d="M66 76c10-10 16 8 26 0s16 6 26-2 14 4 26-2" fill="none" stroke="#7a3b12" strokeWidth="4" strokeLinecap="round" /></>,
  reading: <><rect width="160" height="90" fill="#1c3d6e" /><circle cx="124" cy="22" r="11" fill="#ffe9a8" /><g fill="#fff"><circle cx="24" cy="18" r="1.600" /><circle cx="50" cy="30" r="1.200" /><circle cx="88" cy="14" r="1.600" /><circle cx="146" cy="44" r="1.200" /></g><path d="M80 80C64 68 40 66 18 70V36c22-4 46-2 62 10Z" fill="#fff7e6" /><path d="M80 80c16-12 40-14 62-10V36c-22-4-46-2-62 10Z" fill="#f2e2c4" /><path d="M58 44c4-14 12-22 22-28 10 6 18 14 22 28-8 1-16 4-22 9-6-5-14-8-22-9Z" fill="#3fa27a" /><path d="M66 45l14-20 14 20-14 8Z" fill="#2b7a5a" /></>,
  science: <><rect width="160" height="90" fill="#0f6f78" /><circle cx="128" cy="30" r="17" fill="#ffb84d" /><ellipse cx="128" cy="30" rx="29" ry="7" fill="none" stroke="#ffe3b0" strokeWidth="3" transform="rotate(-18 128 30)" /><path d="M54 14h20v24l20 36c3 6-1 10-7 10H41c-6 0-10-4-7-10l20-36Z" fill="#d9f5f2" /><path d="M46 54h36l12 20c3 6-1 10-7 10H41c-6 0-10-4-7-10Z" fill="#7be0b8" /><g fill="#fff"><circle cx="56" cy="66" r="4" /><circle cx="70" cy="73" r="3" /><circle cx="68" cy="60" r="2" /></g><path d="M51 14h26" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></>,
  history: <><rect width="160" height="90" fill="#f3a65a" /><circle cx="118" cy="30" r="15" fill="#ffe2a0" /><path d="M0 70h160v20H0z" fill="#b5622c" /><path d="M14 72L58 18l44 54Z" fill="#ffd9a0" /><path d="M58 18l44 54H68Z" fill="#d98b45" /><path d="M88 72l28-34 28 34Z" fill="#f8c583" /><path d="M116 38l28 34h-22Z" fill="#c4773a" /></>,
  geography: <><rect width="160" height="90" fill="#8ed1e8" /><path d="M0 90V22l40-12 40 12 40-12 40 12v68Z" fill="#fdf1d3" /><path d="M40 10v80M80 22v68M120 10v80" stroke="#e4cf9d" strokeWidth="2" /><path d="M10 44c12-12 26 2 38-6s22 8 34 2 10 20-4 22-24-6-36 0-36-4-32-18Z" fill="#86c48b" /><path d="M20 76c20-14 44 4 62-8s20-18 38-20" fill="none" stroke="#e4572e" strokeWidth="3" strokeDasharray="5 6" /><path d="M122 50c-8-10-11-14-11-20a11 11 0 0122 0c0 6-3 10-11 20Z" fill="#e4572e" /><circle cx="122" cy="30" r="4" fill="#fff" /></>,
  art: <><rect width="160" height="90" fill="#ffd6de" /><path d="M20 90c-6-30 20-20 26-44S90 22 96 46s34 6 44 44Z" fill="#fff" /><path d="M36 50c0-20 22-32 46-32s44 12 44 30c0 12-12 12-20 12s-8 8-4 12-2 10-18 10c-28 0-48-12-48-32Z" fill="#c98b56" /><circle cx="58" cy="42" r="7" fill="#e4572e" /><circle cx="80" cy="32" r="7" fill="#ffc94d" /><circle cx="103" cy="38" r="7" fill="#2d8fd5" /><circle cx="60" cy="62" r="7" fill="#3fa27a" /><path d="M96 78L142 20" stroke="#7a4a2a" strokeWidth="5" strokeLinecap="round" /><path d="M142 20l8-12-13 7Z" fill="#5d42b0" stroke="#5d42b0" strokeWidth="4" /></>,
  music: <><rect width="160" height="90" fill="#5b3fb0" /><g stroke="#a893ec" strokeWidth="2">{[24, 36, 48, 60, 72].map((y) => <path key={y} d={`M0 ${y}c40-12 80 12 160-2`} fill="none" />)}</g><g fill="#ffd166"><ellipse cx="46" cy="66" rx="11" ry="8" transform="rotate(-18 46 66)" /><ellipse cx="88" cy="58" rx="11" ry="8" transform="rotate(-18 88 58)" /></g><path d="M56 63V24l42-9v40" fill="none" stroke="#ffd166" strokeWidth="5" /><path d="M56 32l42-9" stroke="#ffd166" strokeWidth="8" /><ellipse cx="124" cy="46" rx="8" ry="6" fill="#ff9eb1" /><path d="M131 44V18c6 4 10 8 10 16" fill="none" stroke="#ff9eb1" strokeWidth="4" /></>,
  nature: <><rect width="160" height="90" fill="#bfe6f5" /><circle cx="130" cy="22" r="12" fill="#ffd166" /><Hill d="M0 60q40-26 84-6t76-10v46H0Z" c="#8ccf8e" /><Hill d="M0 74q50-18 96-4t64-6v26H0Z" c="#4f9f64" /><path d="M42 76V48" stroke="#7a4a2a" strokeWidth="6" /><circle cx="42" cy="36" r="19" fill="#2f7d4d" /><circle cx="54" cy="44" r="12" fill="#3f9a62" /><path d="M96 46c-10-12-20 0-10 7 -8 9 6 14 10 3 4 11 18 6 10-3 10-7 0-19-10-7Z" fill="#e4572e" /><path d="M96 44v16" stroke="#3a2417" strokeWidth="2.500" /></>,
  writing: <><rect width="160" height="90" fill="#cfe3ff" /><rect x="26" y="12" width="94" height="90" rx="5" fill="#fff" transform="rotate(-4 73 57)" /><g stroke="#8fb4ea" strokeWidth="2"><path d="M34 34l80-5M35 50l80-5M37 66l80-5" /></g><path d="M40 32c8-14 12 8 20-3s10 6 18-4 8 4 16-3" fill="none" stroke="#1c3d6e" strokeWidth="3" strokeLinecap="round" /><path d="M92 74L136 22l10 8-44 52-13 5Z" fill="#ffc94d" /><path d="M136 22l5-6 10 8-5 6Z" fill="#ff7d66" /></>,
  language: <><rect width="160" height="90" fill="#e4572e" /><path d="M20 16h62a8 8 0 018 8v24a8 8 0 01-8 8H46L30 70V56H20a8 8 0 01-8-8V24a8 8 0 018-8Z" fill="#fff" /><path d="M140 32H88a8 8 0 00-8 8v20a8 8 0 008 8h28l16 13V68h8a8 8 0 008-8V40a8 8 0 00-8-8Z" fill="#ffd166" /><g fill="#e4572e"><circle cx="34" cy="36" r="4" /><circle cx="50" cy="36" r="4" /><circle cx="66" cy="36" r="4" /></g><path d="M98 46h32M98 56h20" stroke="#8a4b10" strokeWidth="4" strokeLinecap="round" /></>,
  sport: <><rect width="160" height="90" fill="#3fa27a" /><path d="M0 62h160v28H0z" fill="#2b7a5a" /><path d="M0 76h160" stroke="#fff" strokeWidth="3" /><circle cx="52" cy="50" r="24" fill="#fff" /><path d="M52 38l11 8-4 13H45l-4-13Z" fill="#1c2b3d" /><path d="M52 26v12M63 46l12-4M59 59l7 11M45 59l-7 11M41 46l-12-4" stroke="#1c2b3d" strokeWidth="3" /><path d="M112 22l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z" fill="#ffd166" /></>,
  faith: <><rect width="160" height="90" fill="#f9d59b" /><path d="M80 0L40 90h80Z" fill="#ffecc4" /><Hill d="M0 72q40-20 80-6t80-6v30H0Z" c="#7bb58a" /><path d="M80 72c-12-9-28-10-44-8V44c16-2 32 0 44 8 12-8 28-10 44-8v20c-16-2-32-1-44 8Z" fill="#fff" /><path d="M80 52v20" stroke="#d1b27c" strokeWidth="2" /><path d="M66 26c8-10 16-4 14 4 8-6 16 0 10 8-8 4-20 2-24-12Z" fill="#fff" /></>,
  home: <><rect width="160" height="90" fill="#ffe3b8" /><path d="M0 70h160v20H0z" fill="#d79a5b" /><path d="M38 44h64v26c0 6-4 10-10 10H48c-6 0-10-4-10-10Z" fill="#e4572e" /><path d="M32 44h76" stroke="#8f2f14" strokeWidth="6" strokeLinecap="round" /><path d="M102 52h12M38 52H26" stroke="#8f2f14" strokeWidth="6" strokeLinecap="round" /><path d="M54 34c-5-7 5-9 0-17M70 34c-5-7 5-9 0-17M86 34c-5-7 5-9 0-17" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><path d="M134 72V44" stroke="#7a4a2a" strokeWidth="5" /><path d="M127 20h14v20a7 7 0 01-14 0Z" fill="#b9793f" /></>,
  other: <><rect width="160" height="90" fill="#16324e" /><path d="M0 90V70L30 46l22 16 34-42 26 32 18-12 30 26v24Z" fill="#fbf8f2" /><path d="M86 20l26 32-16 38h-8Z" fill="#c9d5df" /><path d="M128 8l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="#f6c66a" /></>,
}
const MATCH = [[/math|algebra|geomet|arithm|calc/i, 'math'], [/spell|hand\s?writ|writ|copy|typing|composition/i, 'writing'], [/spanish|french|latin|german|hebrew|greek|sign lang|foreign/i, 'language'], [/language|english|grammar|phonic|ela\b|poet/i, 'english'], [/read|liter|book|story time/i, 'reading'], [/nature|garden|botany|outdoor/i, 'nature'], [/scien|bio|chem|physic|astro|robot|cod/i, 'science'], [/hist|social|civic|govern/i, 'history'], [/geog|map|travel/i, 'geography'], [/art|draw|paint|craft/i, 'art'], [/music|piano|guitar|violin|choir|band/i, 'music'], [/\bpe\b|sport|swim|dance|gym|physical/i, 'sport'], [/bible|scripture|faith|torah|quran|church|religio/i, 'faith'], [/life|home|cook|kitchen|skill/i, 'home']]
export const artFor = (name = '') => (MATCH.find(([re]) => re.test(name)) || [0, 'other'])[1]
export function SubjectArt({ name }) {
  return <svg className="art" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{ART[artFor(name)]}</svg>
}

export function Photo({ id, children, className = 'art' }) {
  const [url, setUrl] = useState(null)
  useEffect(() => { let live = true; setUrl(null); if (id) photoURL(id).then((u) => live && setUrl(u)).catch(() => {}); return () => { live = false } }, [id])
  return url ? <img className={className} src={url} alt="" /> : children
}

// A made-up jacket for a book: a color, a simple pattern and the title.
export const LOOKS = [['#1c4e80', '#f6c66a'], ['#a4333f', '#ffe1c9'], ['#1f7a5a', '#ffe08a'], ['#5b3fb0', '#ffc4d4'], ['#c65b1e', '#fff0c9'], ['#0f6f78', '#ffd8b0'], ['#34405e', '#9fe0d0'], ['#8a5f06', '#fff3d1']]
export const lookOf = (b) => LOOKS[(b.look ?? [...String(b.title)].reduce((n, c) => n + c.charCodeAt(0), 0)) % LOOKS.length]
export function BookJacket({ book }) {
  const [bg, fg] = lookOf(book)
  const p = [...String(book.title)].length % 4
  return (
    <Photo id={book.cover} className="jacket photo">
      <span className="jacket" style={{ background: bg, color: fg }}>
        <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true" fill={fg}>
          {p === 0 && <><path d="M0 60V44L22 24l16 14 22-30 20 26 20-14v40Z" opacity=".5" /><circle cx="80" cy="12" r="6" /></>}
          {p === 1 && <><path d="M0 60q25-26 50-10t50-12v22Z" opacity=".55" /><path d="M50 40L30 40 50 8Z" /><path d="M53 40h16L53 18Z" opacity=".7" /><path d="M26 43h48l-8 9H34Z" /></>}
          {p === 2 && <><path d="M18 60V34l14-16 14 16v26ZM54 60V26l12-14 12 14v34Z" opacity=".6" /><path d="M0 56h100v4H0z" /><path d="M29 60V48h6v12ZM63 60V44h6v16Z" fill={bg} /></>}
          {p === 3 && <><circle cx="50" cy="44" r="24" opacity=".45" /><path d="M50 10l4 14 14 4-14 4-4 14-4-14-14-4 14-4Z" /><path d="M0 54q50-10 100 0v6H0Z" opacity=".7" /></>}
        </svg>
        <b>{book.title}</b>{book.author && <small>{book.author}</small>}
      </span>
    </Photo>
  )
}

// Use a photo of the real book. It stays on this device.
export function CoverPicker({ value, onChange, children, tall = false }) {
  const ref = useRef()
  async function pick(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    try { const id = `cover-${uid()}`; await putPhoto(id, await shrink(f, 500)); onChange(id) } catch { toast('That picture could not be opened. Try a photo or a screenshot') }
  }
  return (
    <div className={`cover-pick ${tall ? 'tall' : ''}`}>
      <span className="cover-frame"><Photo id={value}>{children}</Photo></span>
      <span>
        <button type="button" className="btn small" onClick={() => ref.current.click()}>{value ? 'Change the photo' : 'Use a photo of your book'}</button>
        {value && <button type="button" className="link-btn" onClick={() => { deletePhoto(value).catch(() => {}); onChange(null) }}>Use the drawing</button>}
        <span className="hint">Photos stay on this device</span>
      </span>
      <input ref={ref} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  )
}
