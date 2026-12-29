import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { CloudSun, Share2, Trash2 } from 'lucide-react'
import { OCCASIONS, missing, suggest, week, weather, type Ctx, type Occ, type Outfit } from '../lib/outfits'
import { allItems, findItem, getBlob, patch, remove, useStore } from '../lib/store'
import { wearAll } from '../lib/wear'
import { hasKey, stylist, type Advice } from '../lib/gemini'
import type { Item, Look } from '../lib/types'
import { Chips, Pic, calm, fail, toast } from '../ui/bits'
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], WK: Occ[] = ['oficina', 'oficina', 'diario', 'oficina', 'salir', 'deporte', 'diario']
export function Combine() {
  const s = useStore(x => x), items = allItems(s).filter(i => i.owned), [occ, setOcc] = useState<Occ>('diario'), [temp, setTemp] = useState(22), [rain, setRain] = useState(false), [anchor, setAnchor] = useState(''), [mode, setMode] = useState<'hoy' | 'semana'>('hoy'), [days, setDays] = useState<Occ[]>(WK), [ask, setAsk] = useState(''), [ai, setAi] = useState<Advice | null>(null), [wait, setWait] = useState(false), [locB, setLocB] = useState(false)
  const dt = useDeferredValue(temp), lack = missing(items), ctx: Ctx = { occ, temp: dt, rain, anchor: anchor || undefined, profile: s.profile }
  const list = useMemo(() => mode === 'hoy' ? suggest(items, ctx) : week(items, { ...ctx, anchor: undefined }, days), [items.map(i => i.id + i.updatedAt).join(), occ, dt, rain, anchor, mode, days, s.profile])
  const box = useRef<HTMLDivElement>(null)
  useGSAP(() => { if (!calm()) gsap.from('.outfit', { y: 26, opacity: 0, duration: .45, stagger: .05, ease: 'power3.out', clearProps: 'all' }) }, { scope: box, dependencies: [list, ai] })
  const go = (ids: string[]) => { const left = ids.filter(i => findItem(s, i)); if (!left.length) return toast('Las prendas de ese look ya no están en tu armario', true); if (left.length < ids.length) toast('Algunas prendas de ese look ya no están'); wearAll(left); patch({ view: 'probador' }); scrollTo({ top: 0 }) }
  return <div className="page" ref={box}>
    <header className="hero"><div><h1>¿Qué me pongo?</h1><div className="big"><b>{temp}°</b><span>{rain ? 'con lluvia' : 'sin lluvia'}<br />Sensación térmica</span></div><p>Solo con tu ropa. Si falta algo, te lo digo.</p></div><Chips label="Plan" value={mode} options={[{ id: 'hoy', label: 'Para hoy' }, { id: 'semana', label: 'La semana' }]} onPick={v => { setMode(v); setAi(null) }} /></header>
    <div className="controls block glass">
      {mode === 'hoy' && <Chips label="Ocasión" value={occ} options={OCCASIONS as unknown as { id: Occ; label: string }[]} onPick={v => { setOcc(v); setAi(null) }} />}
      <div className="row">
        <label className="temp">Sensación<input type="range" min={0} max={36} value={temp} onChange={e => setTemp(+e.target.value)} /></label>
        <label className="ck"><input type="checkbox" checked={rain} onChange={e => setRain(e.target.checked)} />Puede llover</label>
        <button className="btn sm" disabled={locB} onClick={async () => { setLocB(true); try { const w = await weather(); setTemp(w.temp); setRain(w.rain) } catch (e) { fail(e) } setLocB(false) }}><CloudSun size={17} />{locB ? 'Leyendo el clima' : 'Usar mi clima'}</button>
        {mode === 'hoy' && <label className="sel">Que incluya<select value={anchor} onChange={e => setAnchor(e.target.value)}><option value="">Cualquier prenda</option>{items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>}
      </div>
      {mode === 'hoy' && hasKey() && <form className="ask" onSubmit={async e => { e.preventDefault(); if (!ask.trim()) return; setWait(true); try { setAi(await stylist(ask, items, s.profile, temp)) } catch (x) { fail(x) } setWait(false) }}><input value={ask} onChange={e => setAsk(e.target.value)} placeholder="Cuéntale a Gemini el plan: primera cita en un bar de vinos, relajado pero arreglado" aria-label="Pedido para el estilista" /><button className="btn main" disabled={wait}>{wait ? 'Pensando' : 'Pedir ideas'}</button></form>}
    </div>
    {lack.length > 0 && <p className="note glass">Para armar outfits completos te falta {lack.join(' y ')}. Agrégalo en Armario.</p>}
    {ai ? <><div className="outfits">{ai.outfits.map((o, n) => <Card key={n} ids={o.ids} why={[o.razon, 'Cambio posible: ' + o.cambio]} onWear={() => go(o.ids)} />)}</div>{ai.falta && <p className="note glass">{ai.falta}</p>}<button className="link" onClick={() => setAi(null)}>Volver a las sugerencias automáticas</button></>
      : <div className="outfits">{list.map((o: Outfit, n) => <Card key={n + o.ids.join()} ids={o.ids} why={o.why} score={o.score} onWear={() => go(o.ids)} head={mode === 'semana' ? <div className="day"><b>{DAYS[n]}</b><select aria-label={'Plan del ' + DAYS[n]} value={days[n]} onChange={e => setDays(days.map((d, i) => i === n ? e.target.value as Occ : d))}>{OCCASIONS.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div> : undefined} />)}</div>}
    {s.looks.length > 0 && <section className="cat block glass"><h2>Looks guardados</h2><div className="looks">{s.looks.map(l => <LookCard key={l.id} l={l} onWear={() => go(l.items)} />)}</div></section>}
  </div>
}
function Card({ ids, why, score, onWear, head }: { ids: string[]; why: string[]; score?: number; onWear: () => void; head?: React.ReactNode }) {
  const s = useStore(x => x), it = ids.map(i => findItem(s, i)).filter((x): x is Item => !!x)
  return <article className="outfit block glass">{head}<button className="lay" onClick={onWear} aria-label={'Probarme: ' + it.map(i => i.name).join(', ')}>{it.map(i => <span key={i.id} className={'l-' + i.cat}><Pic x={i} /></span>)}</button>
    <ul>{why.map(w => <li key={w}>{w}</li>)}</ul><div className="row"><button className="btn sm main" onClick={onWear}>Probármelo</button>{score != null && <span className="pct"><b>{Math.round(score * 100)}</b> de encaje</span>}</div></article>
}
function LookCard({ l, onWear }: { l: Look; onWear: () => void }) {
  const [sure, set] = useState(false)
  return <figure><button onClick={onWear} aria-label={'Ponerme ' + l.name}><Pic x={l} alt={l.name} /></button><figcaption>{l.name}{l.render ? ' (IA)' : ''}<span>
    <button className="ib" aria-label="Compartir" onClick={async () => { try { const b = await getBlob(l.id); const f = new File([b!], 'look.jpg', { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: l.name }); else (await import('../lib/img')).save(b!, 'look.jpg') } catch (e) { if ((e as Error).name !== 'AbortError') fail(e) } }}><Share2 size={17} /></button>
    <button className={'ib' + (sure ? ' danger' : '')} aria-label={sure ? 'Confirmar borrado' : 'Borrar'} onClick={() => sure ? remove('looks', l.id) : set(true)}><Trash2 size={17} />{sure && ' ¿Seguro?'}</button></span></figcaption></figure>
}
