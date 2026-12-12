import { useRef, useState } from 'react'
import { putPhoto, shrink } from './photos.js'
import { today, uid, update, useStore } from './store.js'
import { Field, Icon, Modal, toast } from './ui.jsx'

export default function SampleModal({ kidId, onClose }) {
  const s = useStore()
  const [kid, setKid] = useState(kidId || s.kids[0]?.id)
  const subjects = s.subjects.filter((x) => x.kidId === kid)
  const [subjectId, setSubjectId] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const camRef = useRef(); const libRef = useRef()
  const onPick = (e) => { setFiles((f) => [...f, ...Array.from(e.target.files || [])]); e.target.value = '' }
  async function saveAll() {
    setBusy(true)
    try {
      const made = []
      for (const file of files) {
        const blob = await shrink(file)
        const id = uid()
        await putPhoto(id, blob)
        made.push(id)
      }
      const sub = s.subjects.find((x) => x.id === subjectId)
      update((d) => made.forEach((id) => d.samples.push({ id, kidId: kid, subjectId: subjectId || null, subject: sub?.name || 'General', date, note: note.trim() })))
      toast(made.length === 1 ? 'Work sample saved to the portfolio' : `${made.length} work samples saved to the portfolio`)
      onClose()
    } catch { toast('That photo could not be saved on this device'); setBusy(false) }
  }
  return (
    <Modal title="Snap a work sample" onClose={onClose}>
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
      <input ref={libRef} type="file" accept="image/*" multiple hidden onChange={onPick} />
      <div className="snap-buttons">
        <button className="btn primary" onClick={() => camRef.current.click()}><Icon name="camera" /> Take a photo</button>
        <button className="btn" onClick={() => libRef.current.click()}>Choose from library</button>
      </div>
      <p className="hint">Photograph the work, not the child. Photos stay on this device</p>
      {files.length > 0 && <ul className="file-list">{files.map((f, i) => <li key={i}><img src={URL.createObjectURL(f)} alt="" /><button className="icon-btn" aria-label="Remove photo" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button></li>)}</ul>}
      {s.kids.length > 1 && <Field label="Whose work"><select value={kid} onChange={(e) => { setKid(e.target.value); setSubjectId('') }}>{s.kids.map((k) => <option key={k.id} value={k.id}>{k.nick}</option>)}</select></Field>}
      <div className="row">
        <Field label="Subject"><select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="">General</option>{subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value || today())} /></Field>
      </div>
      <Field label="Note"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional, like Fractions page 42" /></Field>
      <div className="modal-actions"><button className="btn primary" disabled={!files.length || busy} onClick={saveAll}>{busy ? 'Saving' : files.length > 1 ? `Save ${files.length} samples` : 'Save sample'}</button></div>
    </Modal>
  )
}
