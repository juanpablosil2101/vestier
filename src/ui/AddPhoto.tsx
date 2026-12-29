import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Camera, Check, Copy, Download, ExternalLink, Images, Sparkles, Upload } from 'lucide-react'
import { save } from '../lib/img'
import { allPhotos, getBlob, patch, remove, savePhoto, useStore } from '../lib/store'
import type { FaceInfo, Photo } from '../lib/types'
import { engine } from '../lib/vestir'
import { bodyPrompt, describeFace, hasKey, picture } from '../lib/gemini'
import { IMAGE_USD } from '../lib/config'
import { Chips, FileBtn, Pic, Sheet, calm, fail, toast, useUrl } from './bits'
const P = () => import('../lib/person')
const BUILD = [{ id: .93, label: 'Delgada' }, { id: 1, label: 'Media' }, { id: 1.08, label: 'Ancha' }, { id: 1.16, label: 'Robusta' }]

export function PhotoSheet({ onClose, start }: { onClose: () => void; start?: string }) {
  const s = useStore(x => x), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [notes, setNotes] = useState<string[]>([]), [sure, setSure] = useState(''), [ed, setEd] = useState(start ?? ''), p = s.photos.find(x => x.id === ed)
  const add = async ([f]: File[]) => {
    setNotes([]); setErr('')
    try { const r = await (await P()).ingest(f, setMsg); toast('Listo, ya estás en el espejo'); setNotes(r.notes); if (r.kind === 'selfie') setEd(r.photo.id); else if (!r.notes.length) onClose() } catch (e) { console.error(e); setErr((e as Error).message || 'No pude leer esa foto.') } setMsg('')
  }
  useEffect(() => { import('../lib/vision').then(v => v.warm()).catch(() => { }) }, [])
  if (p?.face) return <Sheet title="Así te ves en el espejo" onClose={onClose} wide><Avatar p={p} notes={notes} onBack={() => { setEd(''); setNotes([]) }} onDone={() => { onClose(); scrollTo({ top: 0, behavior: 'smooth' }) }} /></Sheet>
  return <Sheet title="Tú en el espejo" onClose={onClose}>
    <Guide />
    <div className="row"><FileBtn className="btn main" onFiles={add}><Images size={18} />Elegir foto</FileBtn><FileBtn capture="user" onFiles={add}><Camera size={18} />Tomar selfie</FileBtn></div>
    <p className="hint">Al subirla confirmas que eres tú o tienes permiso, y que la persona es mayor de edad. La foto se procesa en tu dispositivo.</p>
    {msg && <div className="wait" role="status"><p>{msg}</p><div className="tape-load" /></div>}
    {err && <p className="warn" role="alert">{err}</p>}
    {notes.length > 0 && <ul className="notes">{notes.map(n => <li key={n}>{n}</li>)}</ul>}
    <div className="photos">{allPhotos(s).map(x => <div key={x.id} className={x.id === s.photoId ? 'ph-i on' : 'ph-i'}><button onClick={async () => { (await P()).choose(x); onClose() }}><Pic x={x} alt={x.name} /><span>{x.demo ? x.name + ' (muestra)' : x.name}</span></button>{x.face && <button className="link" onClick={async () => { (await P()).choose(x); setEd(x.id) }}>Ajustar</button>}{!x.demo && <button className="link" onClick={() => sure === x.id ? remove('photos', x.id) : setSure(x.id)}>{sure === x.id ? 'Confirmar borrado' : 'Borrar'}</button>}</div>)}</div>
    <p className="hint">Los modelos de muestra son personas ficticias creadas con IA.</p>
  </Sheet>
}
/** Cómo tomar la foto que mejor funciona. */
function Guide() {
  return <div className="guide"><svg viewBox="0 0 90 120" role="img" aria-label="Persona de frente, de cuerpo entero, con los brazos un poco separados"><rect x="1" y="1" width="88" height="118" rx="10" /><path d="M45 12a8 8 0 0 1 8 8c0 5-3 9-8 9s-8-4-8-9a8 8 0 0 1 8-8zM36 33h18c5 0 8 3 9 7l7 25-4 1-9-20v18l3 44h-7l-6-40h-4l-6 40h-7l3-44V46l-9 20-4-1 7-25c1-4 4-7 9-7z" /></svg>
    <div><p><b>La foto ideal es de cuerpo entero.</b> Es la que da tus proporciones reales.</p><ul><li>De frente, de la cabeza a los pies, brazos un poco separados.</li><li>Ropa deportiva ceñida: camiseta y licra o jogger ajustado. No hace falta ropa interior, y el filtro de la IA puede rechazarla.</li><li>Celular vertical a la altura de la cintura, a unos 3 metros. Pared lisa y luz de frente.</li></ul><p className="hint">También sirve una selfie: la IA arma un cuerpo aproximado.</p></div></div>
}
/** Ajuste del avatar: silueta, contextura, nombre, lectura en JSON y mejora con IA. */
function Avatar({ p, notes, onBack, onDone }: { p: Photo; notes: string[]; onBack: () => void; onDone: () => void }) {
  const f = p.face!, [busy, setBusy] = useState(false), [name, setName] = useState(p.name), box = useRef<HTMLDivElement>(null)
  const re = async (x: Partial<FaceInfo>) => { setBusy(true); try { await (await P()).rebuild(p, x) } catch (e) { fail(e) } setBusy(false) }
  useEffect(() => { if (!calm()) gsap.fromTo(box.current, { rotationY: -14, opacity: .4, transformPerspective: 900 }, { rotationY: 0, opacity: 1, duration: .7, ease: 'power3.out' }) }, [p.updatedAt])
  return <div className="avatar">
    <div className="av-pic" ref={box}><Pic x={p} alt={'Avatar de ' + p.name} /><span className="tag">{p.avatar === 'ia' ? 'Mejorado con IA' : 'Montaje con tu selfie'}</span></div>
    <div className="form">
      <label className="fld">¿Quién es?<input value={name} maxLength={24} onChange={e => setName(e.target.value)} onBlur={() => name.trim() && name !== p.name && savePhoto({ ...p, name: name.trim() })} /></label>
      <div className="lab">Silueta</div><Chips label="Silueta" value={f.silueta} options={[{ id: 'a', label: 'Recta' }, { id: 'b', label: 'Curva' }]} onPick={silueta => re({ silueta })} />
      <div className="lab">Contextura</div><Chips label="Contextura" value={f.contextura} options={BUILD} onPick={contextura => re({ contextura })} />
      {busy && <p className="hint" role="status">Ajustando las proporciones</p>}
      {notes.length > 0 && <div className="note">{notes.join(' ')}</div>}
      <Enhance p={p} />
      <Reading p={p} />
    </div>
    <footer><button className="btn" onClick={onBack}>Usar otra foto</button><button className="btn main" onClick={onDone}><Check size={18} />Verme en el espejo</button></footer>
  </div>
}
function Reading({ p }: { p: Photo }) {
  const f = p.face!, u = useUrl({ id: p.id + ':src', updatedAt: p.updatedAt }), t = JSON.stringify(f, null, 2)
  const R = f.marco, dot = (q: [number, number], i: number) => <i key={i} style={{ left: q[0] * 100 + '%', top: q[1] * 100 + '%' }} />
  return <details className="read"><summary>Lectura del rostro (JSON), calidad {f.calidad.puntaje} de 100</summary>
    {u && <div className="scan"><img src={u} alt="Selfie con el cuadro detectado" /><b style={{ left: R.x * 100 + '%', top: R.y * 100 + '%', width: R.ancho * 100 + '%', height: R.alto * 100 + '%' }} />{[...f.puntos.ojos, f.puntos.nariz, f.puntos.boca, ...f.puntos.orejas].map(dot)}</div>}
    <pre>{t}</pre><button className="btn sm" onClick={() => navigator.clipboard.writeText(t).then(() => toast('JSON copiado'), fail)}><Copy size={16} />Copiar JSON</button>
  </details>
}
function Enhance({ p }: { p: Photo }) {
  const [ok, setOk] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [b, setB] = useState<{ board: Blob; face: Blob } | null>(null), [text, setText] = useState('')
  const run = async (m: string, f: () => Promise<void>) => { setErr(''); setMsg(m); try { await f() } catch (e) { console.error(e); setErr((e as Error).message) } setMsg('') }
  const prep = async () => {
    const x = b ?? await (await P()).faceBoard(p); setB(x); let face = p.face!
    if (hasKey() && !face.ia) { setMsg('Gemini está describiendo tu peinado'); try { face = { ...face, ia: await describeFace(x.face) }; savePhoto({ ...p, face }) } catch (e) { console.warn(e) } }
    const t = bodyPrompt(face); setText(t); return { ...x, t }
  }
  const take = (img: Blob) => run('Midiendo la foto mejorada', async () => { await (await P()).adoptAI(p, img, setMsg); toast('Tu versión mejorada ya está en el espejo') })
  return <details className="read enh" open={p.avatar !== 'ia'}><summary><Sparkles size={17} />Crear mi cuerpo con IA</summary>
    <p>Convierte el montaje en una foto natural de cuerpo entero, con la cabeza en proporción y tu rostro, pelo y tono de piel.</p>
    <label className="ck consent"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />Entiendo que la selfie se envía a la IA que elija (FLUX en Hugging Face o Gemini), y que quien aparece es mayor de edad y está de acuerdo.</label>
    {msg && <div className="wait" role="status"><p>{msg}</p><div className="tape-load" /></div>}
    {err && <p className="warn" role="alert">{err}</p>}
    {engine() === 'flux' && <button className="btn main" disabled={!ok || !!msg} onClick={() => run('Preparando tu selfie', async () => { await (await P()).bodyAI(p, setMsg); toast('Tu cuerpo ya está en el espejo') })}>Crear con un toque</button>}
    {!text ? <button className={engine() === 'flux' ? 'btn sm' : 'btn main'} disabled={!ok || !!msg} onClick={() => run('Preparando la lámina', async () => { await prep() })}>Con mi app de Gemini, sin costo extra</button> : <ol className="steps">
      <li><button className="btn sm" onClick={async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(b!.board) })]); toast('Lámina copiada') } catch { save(b!.board, 'vestier-avatar.jpg'); toast('Descargué la lámina') } }}><Copy size={16} />1. Copiar la lámina</button> <button className="btn sm" onClick={() => save(b!.board, 'vestier-avatar.jpg')} aria-label="Descargar la lámina"><Download size={16} /></button></li>
      <li><button className="btn sm" onClick={() => navigator.clipboard.writeText(text).then(() => toast('Instrucciones copiadas'), fail)}><Copy size={16} />2. Copiar las instrucciones</button></li>
      <li><a className="btn sm" href="https://gemini.google.com/app" target="_blank" rel="noreferrer"><ExternalLink size={16} />3. Abrir Gemini, pegar ambas y enviar</a></li>
      <li><FileBtn className="btn sm main" onFiles={([x]) => take(x)}><Upload size={16} />4. Traer la imagen descargada</FileBtn></li></ol>}
    {hasKey() && <button className="btn sm" disabled={!ok || !!msg} onClick={() => run('Gemini está creando la foto, tarda cerca de un minuto', async () => { const x = await prep(); setMsg('Gemini está creando la foto, tarda cerca de un minuto'); await (await P()).adoptAI(p, await picture(x.t, [x.board]), setMsg); toast('Tu versión mejorada ya está en el espejo') })}>Automático con mi clave (cerca de US${(IMAGE_USD + .004).toFixed(2).replace('.', ',')})</button>}
    {p.avatar === 'ia' && <button className="link" onClick={() => run('Volviendo al montaje', async () => { await (await P()).rebuild(p, {}) })}>Volver al montaje</button>}
  </details>
}
const png = async (b: Blob) => { const i = await createImageBitmap(b), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d')!.drawImage(i, 0, 0); return new Promise<Blob>((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('png')), 'image/png')) }

/** Rostro en círculo, encuadrado con los puntos de la postura. */
export function Face({ p }: { p: Photo }) {
  const u = useUrl(p), q = p.pose.pts, cx = q[0].x, cy = q[0].y, w = Math.max(.06, Math.abs(q[2].x - q[5].x) * 3.9), h = w * p.w / p.h, pos = (c: number, s: number) => `${Math.max(0, Math.min(1, (c - s / 2) / (1 - s))) * 100}%`
  return <span className="face" style={{ backgroundImage: u ? `url("${u}")` : undefined, backgroundSize: `${100 / w}% ${100 / h}%`, backgroundPosition: `${pos(cx, w)} ${pos(cy - h * .04, h)}` }} />
}
/** Cambio rápido de persona sobre el espejo. */
export function People({ onAdd }: { onAdd: () => void }) {
  const s = useStore(x => x), L = [...s.photos].slice(0, 4); if (!L.length) return null
  return <div className="people" role="group" aria-label="Quién se viste">{L.map(p => <button key={p.id} aria-pressed={p.id === s.photoId} aria-label={'Vestir a ' + p.name} title={p.name} onClick={async () => (await P()).choose(p)}><Face p={p} /></button>)}<button className="plus" onClick={onAdd} aria-label="Agregar persona">+</button></div>
}
void getBlob; void patch
