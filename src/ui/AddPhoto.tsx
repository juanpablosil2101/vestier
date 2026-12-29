import { useEffect, useState } from 'react'
import { Camera, Images } from 'lucide-react'
import { open, toBlob } from '../lib/img'
import { allPhotos, patch, putBlob, remove, savePhoto, uid, useStore } from '../lib/store'
import { FileBtn, Pic, Sheet, fail, toast } from './bits'
export function PhotoSheet({ onClose }: { onClose: () => void }) {
  const s = useStore(x => x), [msg, setMsg] = useState(''), [notes, setNotes] = useState<string[]>([]), [sure, setSure] = useState('')
  const add = async ([f]: File[]) => {
    setNotes([]); setMsg('Leyendo la foto')
    try {
      const c = await open(f, 1600), v = await import('../lib/vision'); setMsg('Ubicando hombros, cadera y pies'); const pose = await v.detectPose(c), n = v.checkPose(pose)
      setMsg('Separando rostro, pelo y manos'); const mask = await v.bodyMask(c, pose), id = uid()
      await putBlob(id, await toBlob(c, 'image/jpeg', .9)); await putBlob(id + ':mask', await toBlob(mask, 'image/png'))
      savePhoto({ id, name: 'Foto ' + new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }), w: c.width, h: c.height, pose, updatedAt: 0 }); toast('Listo, ya estás en el espejo'); if (n.length) setNotes(n); else onClose()
    } catch (e) { fail(e) } setMsg('')
  }
  useEffect(() => { import('../lib/vision').then(v => v.warm()).catch(() => { }) }, [])
  return <Sheet title="Tu foto en el espejo" onClose={onClose}>
    <p>Usa una foto de cuerpo entero, de frente, con ropa ajustada, los brazos un poco separados y los pies visibles.</p>
    <div className="row"><FileBtn className="btn main" onFiles={add}><Images size={18} />Elegir foto</FileBtn><FileBtn capture="environment" onFiles={add}><Camera size={18} />Tomar foto</FileBtn></div>
    {msg && <p className="warn" role="status">{msg}</p>}
    {notes.length > 0 && <ul className="notes">{notes.map(n => <li key={n}>{n}</li>)}</ul>}
    <div className="photos">{allPhotos(s).map(p => <div key={p.id} className={p.id === s.photoId ? 'ph-i on' : 'ph-i'}><button onClick={() => { patch({ photoId: p.id, demoPhoto: !!p.demo }); onClose() }}><Pic x={p} alt={p.name} /><span>{p.demo ? p.name + ' (muestra)' : p.name}</span></button>{!p.demo && <button className="link" onClick={() => sure === p.id ? remove('photos', p.id) : setSure(p.id)}>{sure === p.id ? 'Confirmar borrado' : 'Borrar'}</button>}</div>)}</div>
    <p className="hint">Los modelos de muestra son personas ficticias creadas con IA.</p>
  </Sheet>
}
