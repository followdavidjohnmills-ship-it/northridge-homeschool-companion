import { useEffect, useRef, useState } from 'react'
import { Modal } from '../ui.jsx'

// Lets the parent drag black boxes over a name (or anything else) on a photo before it is sent.
// The covered copy is the only one that leaves the device.
export default function CoverTool({ blob, onDone, onClose }) {
  const canvas = useRef()
  const [img, setImg] = useState(null)
  const [boxes, setBoxes] = useState([])
  const [draft, setDraft] = useState(null)
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    const i = new Image(); i.onload = () => setImg(i); i.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  useEffect(() => {
    if (!img || !canvas.current) return
    const c = canvas.current
    const maxW = Math.min(720, window.innerWidth - 56), maxH = Math.min(680, window.innerHeight - 260)
    const k = Math.min(maxW / img.width, maxH / img.height, 1)
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const x = c.getContext('2d')
    x.drawImage(img, 0, 0, c.width, c.height)
    x.fillStyle = '#000'
    for (const b of [...boxes, ...(draft ? [draft] : [])]) x.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height)
  }, [img, boxes, draft])
  const at = (e) => { const r = canvas.current.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))] }
  const start = useRef(null)
  const down = (e) => { e.preventDefault(); canvas.current.setPointerCapture(e.pointerId); start.current = at(e); setDraft({ x: start.current[0], y: start.current[1], w: 0, h: 0 }) }
  const move = (e) => { if (!start.current) return; const [x, y] = at(e); const [sx, sy] = start.current; setDraft({ x: Math.min(x, sx), y: Math.min(y, sy), w: Math.abs(x - sx), h: Math.abs(y - sy) }) }
  const up = () => { if (draft && draft.w > 0.01 && draft.h > 0.005) setBoxes((b) => [...b, draft]); setDraft(null); start.current = null }
  async function done() {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.fillStyle = '#000'
    for (const b of boxes) x.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height)
    onDone(await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9)), boxes.length)
  }
  return (
    <Modal title="Cover a name" onClose={onClose} wide>
      <p className="hint">Drag across any name or anything private. It turns black, and only the covered copy is sent</p>
      <div className="cover-wrap">{img ? <canvas ref={canvas} className="cover-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Photo of the page. Drag to cover part of it" /> : <div className="img-wait cover-wait" />}</div>
      <div className="modal-actions">
        <button className="btn" disabled={!boxes.length} onClick={() => setBoxes((b) => b.slice(0, -1))}>Undo</button>
        <button className="btn primary" disabled={!img} onClick={done}>{boxes.length ? `Done, ${boxes.length} covered` : 'Done'}</button>
      </div>
    </Modal>
  )
}
