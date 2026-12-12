// Practice sheet generators. Seeded so "New problems" gives a fresh page and
// the answer key always matches the page it was printed with.
export function rng(seed) {
  let a = seed >>> 0
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1))
const gcd = (a, b) => (b ? gcd(b, a % b) : a)

export const MATH_TOPICS = ['Addition', 'Subtraction', 'Multiplication', 'Division', 'Mixed review', 'Fractions']

function one(r, topic, g) {
  if (topic === 'Addition') {
    const [lo, hi] = g <= 0 ? [0, 5] : g === 1 ? [0, 10] : g === 2 ? [10, 99] : g === 3 ? [100, 999] : [1000, 9999]
    const a = int(r, lo, hi), b = int(r, lo, hi)
    return { a, b, sym: '+', ans: a + b }
  }
  if (topic === 'Subtraction') {
    const [lo, hi] = g <= 0 ? [0, 5] : g === 1 ? [0, 20] : g === 2 ? [10, 99] : g === 3 ? [100, 999] : [1000, 9999]
    let a = int(r, lo, hi), b = int(r, lo, hi); if (b > a) [a, b] = [b, a]
    return { a, b, sym: '−', ans: a - b }
  }
  if (topic === 'Multiplication') {
    let a, b
    if (g <= 2) { a = int(r, 0, 5); b = int(r, 0, 5) } else if (g === 3) { a = int(r, 2, 10); b = int(r, 2, 10) } else if (g === 4) { a = int(r, 12, 99); b = int(r, 2, 9) } else { a = int(r, 12, 99); b = int(r, 11, 99) }
    return { a, b, sym: '×', ans: a * b }
  }
  if (topic === 'Division') {
    let d, q
    if (g <= 3) { d = int(r, 1, 10); q = int(r, 1, 10) } else if (g === 4) { d = int(r, 2, 12); q = int(r, 2, 12) } else { d = int(r, 2, 9); q = int(r, 12, 120) }
    return { a: d * q, b: d, sym: '÷', ans: q, flat: true }
  }
  if (topic === 'Fractions') {
    const add = r() < 0.5
    if (g <= 4) {
      const den = [2, 3, 4, 5, 6, 8, 10][int(r, 0, 6)]
      let n1 = int(r, 1, den - 1), n2 = int(r, 1, den - 1)
      if (!add && n2 > n1) [n1, n2] = [n2, n1]
      if (!add && n1 === n2) n1 = Math.min(den, n1 + 1)
      const num = add ? n1 + n2 : n1 - n2
      return { frac: [[n1, den], [n2, den]], sym: add ? '+' : '−', ans: fracText(num, den) }
    }
    const d1 = [2, 3, 4, 5, 6, 8][int(r, 0, 5)]; let d2 = [2, 3, 4, 5, 6, 8][int(r, 0, 5)]; if (d2 === d1) d2 = d1 === 8 ? 3 : d1 + 1
    let n1 = int(r, 1, d1 - 1), n2 = int(r, 1, d2 - 1)
    let A = [n1, d1], B = [n2, d2]
    if (!add && n1 * d2 < n2 * d1) [A, B] = [B, A]
    const num = add ? A[0] * B[1] + B[0] * A[1] : A[0] * B[1] - B[0] * A[1]
    return { frac: [A, B], sym: add ? '+' : '−', ans: fracText(num, A[1] * B[1]) }
  }
  const pool = g <= 2 ? ['Addition', 'Subtraction'] : ['Addition', 'Subtraction', 'Multiplication', 'Division']
  return one(r, pool[int(r, 0, pool.length - 1)], g)
}
function fracText(n, d) {
  if (n === 0) return '0'
  const k = gcd(Math.abs(n), d); n /= k; d /= k
  if (d === 1) return String(n)
  if (n > d) return `${Math.floor(n / d)} ${n % d}/${d}`
  return `${n}/${d}`
}
export function mathProblems({ topic, grade, count, seed }) {
  const r = rng(seed * 7919 + topic.length * 131 + grade * 17 + count)
  const out = []; const seen = new Set()
  for (let guard = 0; out.length < count && guard < count * 30; guard++) {
    const p = one(r, topic, grade)
    const key = JSON.stringify([p.a, p.b, p.sym, p.frac])
    if (seen.has(key) && guard < count * 20) continue
    seen.add(key); out.push(p)
  }
  return out
}
export const bandFor = (g) => (g <= 2 ? 'young' : g <= 5 ? 'middle' : 'older')
