import { useEffect, useRef, useState } from 'react'
import { Camera, HardDrive, Images, Eraser, Sparkles, Trash2, Undo2 } from 'lucide-react'
import { CATS, type Cat, type Item } from '../lib/types'
import { canvas, ctx, open, resize, toBlob } from '../lib/img'
import { aiCut, autoCut, floodCut, guessCat, hasGPU, trim, type Cut } from '../lib/cutout'
import { dominant } from '../lib/color'
import { getBlob, putBlob, saveItem, uid } from '../lib/store'
import { hasKey, tagItem } from '../lib/gemini'
import { pickFromDrive } from '../lib/drive'
import { Chips, FileBtn, Sheet, fail, toast } from './bits'
interface Draft { id: string; src: HTMLCanvasElement; cut?: HTMLCanvasElement; how?: Cut['how']; low?: boolean; name: string; cat: Cat; formal: number; warmth: number; pattern: boolean; owned: boolean; widthCm?: number; state: 'proceso' | 'listo'; msg?: string; tagging?: boolean; named?: boolean }
export const FORMAL = [{ id: 1, label: 'Deportivo' }, { id: 2, label: 'Casual' }, { id: 3, label: 'Smart casual' }, { id: 4, label: 'Formal' }, { id: 5, label: 'Gala' }]
export const WARM = [{ id: 0, label: 'Fresca' }, { id: 1, label: 'Ligera' }, { id: 2, label: 'Media' }, { id: 3, label: 'Abrigada' }]
const defWarm: Partial<Record<Cat, number>> = { capa: 2, pantalon: 1, calzado: 1, bufanda: 3, top: 1 }

export function AddItems({ first, onClose }: { first: File[]; onClose: () => void }) {
  const [list, setList] = useState<Draft[]>([]), [busyDrive, setBD] = useState(false), [queue, setQueue] = useState(0), started = useRef(false)
  const up = (id: string, p: Partial<Draft>) => setList(l => l.map(d => d.id === id ? { ...d, ...p } : d))
  const finish = async (id: string, cut: HTMLCanvasElement, how: Cut['how'], low: boolean) => {
    const cat = guessCat(cut); setList(l => l.map(d => d.id === id ? { ...d, cut, how, low, state: 'listo', msg: undefined, ...(d.named ? {} : { cat, warmth: defWarm[cat] ?? 0 }) } : d))
    if (!hasKey()) return
    up(id, { tagging: true })
    try { const t = await tagItem(await toBlob(resize(cut, 512), 'image/webp', .85)); setList(l => l.map(d => d.id === id ? { ...d, tagging: false, ...(d.named ? {} : { name: t.nombre, cat: t.categoria, formal: t.formalidad, warmth: t.abrigo, pattern: t.estampado }) } : d)) } catch (e) { up(id, { tagging: false }); fail(e) }
  }
  const add = async (files: File[]) => {
    const L = files.filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)); setQueue(q => q + L.length) // no se puede guardar mientras queden fotos por abrir
    for (const f of L) {
      const id = uid()
      try { const src = await open(f); setList(l => [...l, { id, src, name: '', cat: 'top', formal: 2, warmth: 1, pattern: false, owned: true, state: 'proceso', msg: 'Recortando' }]); await new Promise(r => setTimeout(r, 30)); const c = await autoCut(src); finish(id, c.cv, c.how, c.quality < .35) } catch (e) { fail(e) }
      setQueue(q => q - 1)
    }
  }
  useEffect(() => { if (!started.current) { started.current = true; add(first) } }, [])
  const ai = async (d: Draft) => { up(d.id, { state: 'proceso', msg: 'Preparando el recortador IA' }); try { const c = await aiCut(resize(d.src, 1100), (_, m) => up(d.id, { msg: m })); await finish(d.id, trim(c).cv, 'ia', false) } catch (e) { up(d.id, { state: 'listo', msg: undefined }); fail(new Error('El recortador IA no pudo abrir en este dispositivo. Prueba en un computador o fotografía la prenda sobre un fondo liso.')); console.error(e) } }
  const save = async () => { try {
    for (const d of list) if (d.cut) { const c = resize(d.cut, 1000), colors = dominant(ctx(c).getImageData(0, 0, c.width, c.height).data); await putBlob(d.id, await toBlob(c)); const i: Item = { id: d.id, name: d.name.trim() || `${CATS.find(x => x.id === d.cat)!.label} ${colors[0].name}`, cat: d.cat, colors, formal: d.formal, warmth: d.warmth, pattern: d.pattern, owned: d.owned, widthCm: d.widthCm, updatedAt: 0 }; saveItem(i) }
    toast(list.length === 1 ? 'Prenda guardada' : `${list.length} prendas guardadas`); onClose()
  } catch (e) { fail((e as Error).name === 'QuotaExceededError' ? new Error('No queda espacio en este dispositivo. Libera espacio e inténtalo otra vez; tus prendas siguen aquí.') : e) } }
  const ready = !queue && list.length > 0 && list.every(d => d.state === 'listo')
  return <Sheet title="Agregar ropa" onClose={onClose} wide guard={list.length ? 'Hay prendas sin guardar.' : undefined}>
    <div className="row">
      <FileBtn capture="environment" onFiles={add}><Camera size={18} />Tomar foto</FileBtn>
      <FileBtn multiple onFiles={add}><Images size={18} />Elegir fotos</FileBtn>
      <button className="btn" disabled={busyDrive} onClick={async () => { setBD(true); try { const f = await pickFromDrive(); if (f.length) add(f) } catch (e) { fail(e) } setBD(false) }}><HardDrive size={18} />{busyDrive ? 'Abriendo Drive' : 'Traer de Drive'}</button>
    </div>
    <p className="hint">Mejor resultado: prenda extendida, vista de frente, mangas separadas del cuerpo y fondo liso de otro color.</p>
    <div className="drafts">{list.map(d => <article key={d.id} className="draft">
      <CutView d={d} onCut={c => up(d.id, { cut: c })} />
      <div className="form">
        {d.low && d.state === 'listo' && <p className="warn">El fondo es complejo y el recorte puede fallar. {hasGPU() ? 'Usa el recorte con IA.' : 'Usa el recorte con IA o repite la foto sobre un fondo liso.'}</p>}
        <div className="row tight">
          <button className="btn sm" disabled={d.state !== 'listo'} onClick={() => ai(d)}><Sparkles size={16} />Recortar con IA</button>
          <label className="slide">Fondo<input type="range" min={5} max={34} defaultValue={12} disabled={d.state !== 'listo'} onChange={e => { const c = trim(floodCut(d.src, +e.target.value)); up(d.id, { cut: c.cv, how: 'liso', low: false }) }} aria-label="Cuánto fondo quitar" /></label>
          <button className="ib" onClick={() => setList(l => l.filter(x => x.id !== d.id))} aria-label="Descartar"><Trash2 size={18} /></button>
        </div>
        <label className="fld">Nombre<input value={d.name} placeholder={d.tagging ? 'Gemini la está describiendo' : 'Ej. Camisa de lino terracota'} onChange={e => up(d.id, { name: e.target.value, named: true })} /></label>
        <Chips label="Categoría" value={d.cat} options={CATS} onPick={cat => up(d.id, { cat, warmth: defWarm[cat] ?? 0, named: true })} />
        <Fields v={d} on={p => up(d.id, { ...p, named: true })} />
      </div>
    </article>)}</div>
    {list.length > 0 && <footer><button className="btn main" disabled={!ready} onClick={save}>{ready ? (list.length === 1 ? 'Guardar prenda' : `Guardar ${list.length} prendas`) : 'Recortando'}</button></footer>}
  </Sheet>
}
type FV = Pick<Item, 'formal' | 'warmth' | 'pattern' | 'owned' | 'widthCm' | 'cat'>
export function Fields({ v, on }: { v: FV; on: (p: Partial<FV>) => void }) {
  const wide = ['top', 'capa', 'vestido'].includes(v.cat) ? 'Ancho de axila a axila (cm)' : ['pantalon', 'falda'].includes(v.cat) ? 'Ancho de cintura extendida (cm)' : ''
  return <>
    <div className="lab">Qué tan formal</div><Chips label="Qué tan formal" value={v.formal} options={FORMAL} onPick={formal => on({ formal })} />
    <div className="lab">Qué tanto abriga</div><Chips label="Qué tanto abriga" value={v.warmth} options={WARM} onPick={warmth => on({ warmth })} />
    <div className="row"><label className="ck"><input type="checkbox" checked={v.pattern} onChange={e => on({ pattern: e.target.checked })} />Tiene estampado</label><label className="ck"><input type="checkbox" checked={!v.owned} onChange={e => on({ owned: !e.target.checked })} />Aún no la compro</label></div>
    {wide && <label className="fld">{wide}<input type="number" inputMode="decimal" min={15} max={120} value={v.widthCm ?? ''} placeholder="Opcional, para ver la talla real" onChange={e => on({ widthCm: e.target.value ? +e.target.value : undefined })} /></label>}
  </>
}
/** Vista del recorte con borrador manual. */
function CutView({ d, onCut }: { d: Draft; onCut: (c: HTMLCanvasElement) => void }) {
  const r = useRef<HTMLCanvasElement>(null), [er, setEr] = useState(false), undo = useRef<HTMLCanvasElement[]>([]), [n, setN] = useState(0), last = useRef<[number, number] | null>(null)
  useEffect(() => { const c = r.current!, s = d.cut ?? d.src; c.width = s.width; c.height = s.height; ctx(c).drawImage(s, 0, 0) }, [d.cut, d.src])
  const at = (e: React.PointerEvent): [number, number] => { const b = r.current!.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * r.current!.width, (e.clientY - b.top) / b.height * r.current!.height] }
  const paint = (p: [number, number]) => { const g = ctx(r.current!); g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = Math.max(r.current!.width, r.current!.height) * .045; g.lineCap = 'round'; g.beginPath(); g.moveTo(...(last.current ?? p)); g.lineTo(p[0] + .01, p[1]); g.stroke(); g.restore(); last.current = p }
  const copy = () => { const c = canvas(r.current!.width, r.current!.height); ctx(c).drawImage(r.current!, 0, 0); return c }
  return <div className="cut">
    <canvas ref={r} className={er ? 'er' : ''} style={{ touchAction: er ? 'none' : 'auto' }} onPointerDown={e => { if (!er) return; undo.current.push(copy()); setN(undo.current.length); r.current!.setPointerCapture(e.pointerId); last.current = null; paint(at(e)) }} onPointerMove={e => er && last.current && paint(at(e))} onPointerUp={() => { if (er && last.current) { last.current = null; onCut(copy()) } }} />
    {d.state === 'proceso' && <div className="cut-msg">{d.msg}</div>}
    {d.state === 'listo' && <div className="cut-t"><button className="btn sm" aria-pressed={er} onClick={() => setEr(!er)}><Eraser size={16} />Borrar a mano</button>{n > 0 && <button className="ib" aria-label="Deshacer" onClick={() => { const c = undo.current.pop(); setN(undo.current.length); if (c) onCut(c) }}><Undo2 size={18} /></button>}</div>}
  </div>
}
export function EditItem({ item, onClose, onDelete }: { item: Item; onClose: () => void; onDelete: () => void }) {
  const [v, setV] = useState(item), [sure, setSure] = useState(false), [u, setU] = useState('')
  useEffect(() => { let x = ''; getBlob(item.id).then(b => { if (b) setU(x = URL.createObjectURL(b)) }); return () => URL.revokeObjectURL(x) }, [])
  return <Sheet title="Editar prenda" onClose={onClose}>
    <div className="edit"><div className="cut">{u && <img src={u} alt="" />}</div><div className="form">
      <label className="fld">Nombre<input value={v.name} onChange={e => setV({ ...v, name: e.target.value })} /></label>
      <Chips label="Categoría" value={v.cat} options={CATS} onPick={cat => setV({ ...v, cat })} />
      <Fields v={v} on={p => setV({ ...v, ...p })} />
      {v.cat === 'top' && <label className="ck"><input type="checkbox" checked={!!v.tucked} onChange={e => setV({ ...v, tucked: e.target.checked })} />Usarla por dentro del pantalón</label>}
    </div></div>
    <footer>{sure ? <button className="btn danger" onClick={onDelete}>Sí, borrar la prenda</button> : <button className="btn" onClick={() => setSure(true)}><Trash2 size={17} />Borrar</button>}<button className="btn main" onClick={() => { saveItem({ id: v.id, name: v.name.trim() || item.name, cat: v.cat, formal: v.formal, warmth: v.warmth, pattern: v.pattern, owned: v.owned, widthCm: v.widthCm, tucked: v.tucked, colors: v.colors, updatedAt: 0 }); toast('Cambios guardados'); onClose() }}>Guardar cambios</button></footer>
  </Sheet>
}
