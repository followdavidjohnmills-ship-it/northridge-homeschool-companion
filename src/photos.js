// Work sample photos stay on the device in IndexedDB. Each is shrunk first so a
// year of samples stays small.
const DB = 'nhc-photos'
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('photos')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function tx(mode, fn) {
  const db = await open()
  return new Promise((res, rej) => {
    const t = db.transaction('photos', mode)
    const req = fn(t.objectStore('photos'))
    t.oncomplete = () => res(req?.result)
    t.onerror = () => rej(t.error)
  })
}
export const putPhoto = (id, blob) => tx('readwrite', (s) => s.put(blob, id))
export const getPhoto = (id) => tx('readonly', (s) => s.get(id))
export const deletePhoto = (id) => tx('readwrite', (s) => s.delete(id))
export const clearPhotos = () => tx('readwrite', (s) => s.clear())

export async function shrink(file, max = 1600) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82))
  } finally { URL.revokeObjectURL(url) }
}
export const blobToDataURL = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob) })
export const dataURLToBlob = async (d) => (await fetch(d)).blob()

const cache = new Map()
export async function photoURL(id) {
  if (cache.has(id)) return cache.get(id)
  const blob = await getPhoto(id)
  if (!blob) return null
  const u = URL.createObjectURL(blob)
  cache.set(id, u)
  return u
}
