import { useEffect, useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { Camera, Download, Heart, ImagePlus, LayoutGrid, RotateCcw, Shuffle, Sparkles, User, Video, X } from "lucide-react"
import { ADJ0, CATS, type Cat, type Item } from '../lib/types'
import { allItems, currentPhoto, findItem, getState, putBlob, saveItem, saveLook, uid, useStore } from '../lib/store'
import { toggle, wearAll, wornItems } from '../lib/wear'
import { rate, suggest } from '../lib/outfits'
import { flatter } from '../lib/color'
import { body, pxPerCm } from '../lib/fit'
import { Stage, setAdj, type StageApi } from '../ui/Stage'
import { Rail } from '../ui/Rail'
import { Rack } from '../ui/Rack'
import { People, PhotoSheet } from '../ui/AddPhoto'
import type { Open } from '../ui/Detail'
import { Realistic, saveImg } from '../ui/Realistic'
import { Real, Working } from '../ui/Real'
import { agreed, engine, girar, recall, traer, vestir, type View } from '../lib/vestir'
import { Chips, Pic, fail, toast } from '../ui/bits'
export function Fitting({ onAdd, onEdit, onOpen }: { onAdd: () => void; onEdit: (i: Item) => void; onOpen: (o: Open) => void }) {
  const [grid, setGrid] = useState(() => { try { return localStorage.getItem('vestier_vista') === 'lista' } catch { return false } }), view = (v: boolean) => { setGrid(v); try { localStorage.setItem('vestier_vista', v ? 'lista' : '3d') } catch { } }
  const s = useStore(x => x), st = useRef<StageApi>(null), [sel, setSel] = useState<string | null>(null), [cat, setCat] = useState<Cat | 'todo'>('todo'), [photo, setPhoto] = useState(false), [real, setReal] = useState(false), [live, setLive] = useState(false), [res, setRes] = useState<{ b: Blob; u: string; v: View } | null>(null), [job, setJob] = useState(''), [err, setErr] = useState(''), run = useRef(0)
  const items = allItems(s), worn = wornItems(s), ph = currentPhoto(s), cur = worn.find(i => i.id === sel) ?? null, adj = cur && s.adj[ph.id + ':' + cur.id] || ADJ0
  const cats = useMemo(() => [{ id: 'todo' as const, label: 'Todo' }, ...CATS.filter(c => items.some(i => i.cat === c.id)).map(c => ({ id: c.id, label: c.plural }))], [items])
  const show = cat === 'todo' ? items : items.filter(i => i.cat === cat)
  const box = useRef<HTMLDivElement>(null)
  useGSAP(() => { gsap.from('.panel', { y: 14, opacity: 0, duration: .4, ease: 'power2.out', clearProps: 'all' }) }, { scope: box, dependencies: [cur?.id] })
  // la foto con IA corresponde a un conjunto exacto: si cambia, se retira
  // y si ese conjunto ya se había revelado con esta persona, vuelve al instante
  const outfit = [s.account, ph.id, ph.updatedAt, ...s.worn].join(); useEffect(() => { let on = true; run.current++; setJob(''); setErr(''); setRes(null); if (worn.length && !live) recall(ph, worn, 'frente').then(b => { if (on && b) setRes({ b, u: URL.createObjectURL(b), v: 'frente' }) }).catch(() => { }); return () => { on = false } }, [outfit, live])
  const work = async (f: (say: (m: string) => void) => Promise<Blob>, v: View) => { const n = ++run.current, say = (m: string) => { if (run.current === n) setJob(m) }; setErr(''); setSel(null); say('Preparando la foto'); try { const b = await f(say); if (run.current === n) setRes({ b, u: URL.createObjectURL(b), v }) } catch (e) { console.warn(e); if (run.current === n) setErr((e as Error).message) } if (run.current === n) setJob('') }
  const go = (again = false) => { if (!worn.length) return toast('Ponte algo primero', true); setLive(false); if (!agreed() || !engine()) return setReal(true); work(async say => vestir(await st.current!.person(), ph, worn, say, again), 'frente') }
  const turn = async (v: View) => { const b = await recall(ph, worn, v); if (b) return setRes({ b, u: URL.createObjectURL(b), v }); const f = await recall(ph, worn, 'frente'); if (!engine()) return toast('Para girar, conecta el espejo real en «Otras formas».', true); if (f && v !== 'frente') work(say => girar(f, ph, worn, v, say), v) }
  const title = useRef<HTMLHeadingElement>(null); useEffect(() => { if (sel) title.current?.focus({ preventScroll: true }) }, [sel])
  const swap = async (f: () => void) => { const c = st.current?.curtain; setRes(null); await c?.close(); f(); setTimeout(() => c?.open(), 120) }
  const shuffle = () => swap(() => { const all = suggest(items.filter(i => i.owned), { occ: 'diario', temp: 20, profile: s.profile }, 14), now = getState().worn.join(), pool = all.filter(o => o.ids.join() !== now); if (!pool.length) return toast('Agrega más prendas para poder combinar', true); wearAll(pool[Math.floor(Math.random() * Math.min(pool.length, 12))].ids) })
  const like = async () => {
    if (!worn.length) return toast('Ponte algo antes de guardar', true)
    try { const id = uid(), b = res?.b ?? await st.current!.snap(); await putBlob(id, b); saveLook({ id, name: 'Look ' + new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }), items: worn.map(i => i.id), photoId: ph.id, render: !!res, updatedAt: 0 }); worn.filter(i => !i.demo).forEach(i => saveItem({ ...i, worn: Date.now() })); toast('Look guardado en Combinar') } catch (e) { fail(e) }
  }
  const real_ = async (img: Blob) => { setReal(false); run.current++; let b = img; try { b = await traer(img, await st.current!.person(), ph, worn) } catch (e) { console.warn(e) } const c = st.current?.curtain; (async () => { await c?.close(); setRes({ b, u: URL.createObjectURL(b), v: 'frente' }); setTimeout(() => c?.open(), 250) })() }
  const set = (p: Partial<typeof ADJ0>) => cur && setAdj(ph.id, cur.id, { ...adj, ...p })
  const face = worn.find(i => i.cat === 'capa') ?? worn.find(i => i.cat === 'top' || i.cat === 'vestido')
  const score = useMemo(() => rate(worn, s.profile), [s.worn, s.items, s.profile])
  const tip = s.profile.tone && face ? flatter(face.colors[0].hex, s.profile.tone) : null
  return <div className="fit" ref={box}>
    <section className="stage-col">
      <div className="frame">
        <Stage ref={st} sel={sel} onSel={setSel} live={live} onLiveError={() => setLive(false)} />
        {!live && <People onAdd={() => setPhoto(true)} />}
        {res && <Real u={res.u} view={res.v} ratio={ph.w / ph.h} busy={!!job} onView={turn} onClose={() => setRes(null)} onAgain={() => go(true)} />}
        {job && <Working msg={job} ratio={ph.w / ph.h} onStop={() => { run.current++; setJob('') }} />}
        <div className="tools glass">
          <button onClick={() => setPhoto(true)}><User size={20} /><span>Mi foto</span></button>
          <button aria-pressed={live} onClick={() => { setRes(null); setSel(null); setLive(!live) }}><Video size={20} /><span>{live ? 'Salir' : 'En vivo'}</span></button>
          <button onClick={shuffle}><Shuffle size={20} /><span>Sorpréndeme</span></button>
          <button onClick={like}><Heart size={20} /><span>Guardar</span></button>
          <button onClick={async () => { try { saveImg(res?.b ?? await st.current!.snap()) } catch (e) { fail(e) } }}><Download size={20} /><span>Descargar</span></button>
        </div>
      </div>
      {err && <p className="warn" role="alert">{err}</p>}
      <div className="row dress"><button className="btn main" disabled={!!job || !!res} onClick={() => go()}><Sparkles size={18} />{job ? 'Vistiéndote' : res ? 'Ya estás vestido' : 'Vestirme de verdad'}</button><button className="btn" onClick={() => { setLive(false); setReal(true) }}>Otras formas</button></div>
      {!res && !job && <p className="hint">Esto es un boceto para elegir prendas. «Vestirme de verdad» las ajusta a tu cuerpo.</p>}
    </section>
    <section className="side">
      {ph.demo && !live && <button className="callout glass" onClick={() => setPhoto(true)}><ImagePlus size={22} /><span><b>Este es un modelo de muestra.</b> Sube una selfie o una foto de cuerpo entero para verte tú.</span></button>}
      <div className="block closet glass">
        <div className="head"><h2>Tu perchero</h2><div className="row"><button className="btn sm" aria-pressed={grid} onClick={() => view(!grid)}><LayoutGrid size={16} />{grid ? 'Ver en 3D' : 'Ver todo'}</button><button className="btn sm" onClick={onAdd}><Camera size={16} />Agregar mi ropa</button></div></div>
        <Chips label="Filtrar prendas" value={cat} options={cats} onPick={setCat} />
        {grid ? <Rail items={show} worn={s.worn} onPick={i => { setRes(null); toggle(i); if (sel === i.id) setSel(null) }} onMore={onEdit} /> : <Rack items={show} worn={s.worn} onPick={i => { setRes(null); toggle(i); if (sel === i.id) setSel(null) }} onOpen={(i, from) => onOpen({ id: i.id, list: show, from })} />}
      </div>
      <div className="duo">
      {score && !cur && !live && <div className="block score glass" role="group" aria-label="Lectura del look">
        <div className="big"><b>{score.score}</b><span>de 100<br />Encaje del look</span></div>
        <dl className="three"><div><dt>Ideal para</dt><dd>{score.occasion}</dd></div><div><dt>Clima</dt><dd>{score.from === score.to ? score.from : `${score.from} a ${score.to}`} °C</dd></div><div><dt>Color</dt><dd>{score.color} de 100</dd></div></dl>
      </div>}
      <div className="block panel glass">
        <h2 ref={title} tabIndex={-1}>{cur ? cur.name : 'Llevas puesto'}</h2>
        {cur ? <div className="adj">
          <p className="hint">Arrástrala en el espejo. Con dos dedos la agrandas o giras.</p>
          <label>Lado<input type="range" min={-.4} max={.4} step={.004} value={adj.dx} onChange={e => set({ dx: +e.target.value })} /></label>
          <label>Altura<input type="range" min={-.5} max={.5} step={.004} value={adj.dy} onChange={e => set({ dy: +e.target.value })} /></label>
          <label>Tamaño<input type="range" min={.7} max={1.4} step={.01} value={adj.s} onChange={e => set({ s: +e.target.value })} /></label>
          <label>Largo<input type="range" min={.7} max={1.4} step={.01} value={adj.sy} onChange={e => set({ sy: +e.target.value })} /></label>
          <label>Giro<input type="range" min={-.4} max={.4} step={.005} value={adj.r} onChange={e => set({ r: +e.target.value })} /></label>
          <Ease item={cur} />
          <div className="row"><button className="btn sm" onClick={() => setAdj(ph.id, cur.id, null)}><RotateCcw size={16} />Ajuste automático</button><button className="btn sm" onClick={() => { toggle(cur); setSel(null) }}>Quitar</button><button className="btn sm main" onClick={() => setSel(null)}>Listo</button></div>
        </div> : worn.length ? <>
          <ul className="worn">{worn.map(i => <li key={i.id}><button onClick={() => setSel(i.id)}><Pic x={i} /><span>{i.name}</span></button><button className="ib" onClick={() => toggle(i)} aria-label={'Quitar ' + i.name}><X size={17} /></button></li>)}</ul>
          {tip != null && face && <p className="hint">{tip > .68 ? `El ${face.colors[0].name} cerca del rostro va muy bien con tu piel.` : tip < .42 ? `El ${face.colors[0].name} te apaga un poco. Prueba uno de tus colores.` : `El ${face.colors[0].name} es una opción segura para tu tono.`}</p>}
        </> : <p>Toca una prenda del perchero para probártela.</p>}
      </div>
      </div>
    </section>
    {photo && <PhotoSheet onClose={() => setPhoto(false)} />}
    {real && st.current && <Realistic stage={st.current} onClose={() => setReal(false)} onResult={real_} onGo={() => setTimeout(() => go(), 60)} />}
  </div>
}
/** Con medidas reales, compara el ancho de la prenda con el cuerpo. */
function Ease({ item }: { item: Item }) {
  const s = useStore(x => x), ph = currentPhoto(s), cm = s.profile.heightCm
  if (!['top', 'capa', 'vestido', 'pantalon', 'falda'].includes(item.cat)) return null
  if (!item.widthCm || !cm || ph.demo) return <p className="hint">{ph.demo ? 'Con tu foto, tu estatura y el ancho de la prenda verás la talla real.' : !cm ? 'Escribe tu estatura en Ajustes para medir en centímetros.' : 'Edita la prenda y escribe su ancho para ver la talla real.'}</p>
  const b = body(ph.pose, ph.w, ph.h), k = pxPerCm(b, cm), low = item.cat === 'pantalon' || item.cat === 'falda', me = (low ? b.bw * .92 : b.sw * 1.08) / k, d = item.widthCm - me
  return <p className="measure"><b>{d >= 0 ? '+' : ''}{d.toFixed(0)} cm</b> frente a tu {low ? 'cintura' : 'torso'} de unos {me.toFixed(0)} cm de ancho: {d < 1 ? 'ajustada' : d < 6 ? 'corte regular' : d < 12 ? 'holgada' : 'muy amplia'}. Margen de ±3 cm.</p>
}
void findItem
