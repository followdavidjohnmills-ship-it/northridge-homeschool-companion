// Kids mode: a child can check things off but not change the plan. It is on either because this
// device was joined with a child's code, or because a parent handed over their own device.
import { useSyncExternalStore } from 'react'
const KEY = 'nhc.kidmode'
let own = null, device = null, snap = { on: false, kidId: null, device: false }
try { own = JSON.parse(localStorage.getItem(KEY)) } catch { /* none */ }
const ls = new Set()
function calc() { const m = device || own; snap = { on: !!m, kidId: m?.kidId || null, device: !!device }; ls.forEach((l) => l()) }
calc()
export const kidMode = () => snap
export const useKidMode = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l) }, () => snap)
export function setKidMode(m) { own = m; try { m ? localStorage.setItem(KEY, JSON.stringify(m)) : localStorage.removeItem(KEY) } catch { /* memory only */ } calc() }
export function setKidDevice(m) { device = m; calc() }
export async function pinHash(pin) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`companion-pin:${pin}`)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('') }
