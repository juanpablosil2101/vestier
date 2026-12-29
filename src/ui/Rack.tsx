import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ChevronLeft, ChevronRight, Maximize2, Plus, X } from 'lucide-react'
import type { Item } from '../lib/types'
import { fly } from '../lib/motion'
import { Pic, calm } from './bits'
export const HANG = new Set(['top', 'capa', 'pantalon', 'falda', 'vestido', 'bufanda'])
export const Hook = () => <svg className="hook" viewBox="0 0 60 26" aria-hidden="true"><path d="M30 14V9a4.5 4.5 0 1 0-4.5-4.5M30 14 5 25h50Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>
/** Con suficientes prendas el perchero da la vuelta completa. */
const LOOP = 7
/**
 * Perchero en 3D: las prendas cuelgan de perfil y la del centro gira de frente.
 * Todo son transformaciones CSS movidas por GSAP: no necesita WebGL y corre igual sin tarjeta gráfica.
 */
export function Rack({ items, worn, onPick, onOpen }: { items: Item[]; worn: string[]; onPick: (i: Item) => void; onOpen: (i: Item, from: HTMLElement | null) => void }) {
  const box = useRef<HTMLDivElement>(null), pos = useRef({ p: 0, v: 0 }), [at, setAt] = useState(0), key = items.map(i => i.id).join(), drag = useRef<{ x: number; p: number; moved: boolean; lx: number; lt: number; v: number } | null>(null)
  const cur = items[Math.min(at, items.length - 1)]
  const paint = () => {
    const el = box.current; if (!el) return; const N = items.length, W = el.clientWidth, cg = Math.min(190, W * .25), L = el.querySelectorAll<HTMLElement>('.rk'), sp = Math.max(30, Math.min(54, (W / 2 - cg) / 6)), P = pos.current
    L.forEach((n, i) => { let d = i - P.p; if (N >= LOOP) { d = ((d % N) + N) % N; if (d > N / 2) d -= N } const a = Math.abs(d), q = Math.min(1, a), s = Math.sign(d), e = q * q * (3 - 2 * q)
      n.style.transform = `translate3d(${(s * (e * cg + Math.max(0, a - 1) * sp)).toFixed(1)}px,0,${(-150 * e - Math.max(0, a - 1) * 14).toFixed(1)}px) rotateY(${(-s * 66 * e).toFixed(1)}deg) rotateZ(${(P.v * -3 * (1 - e * .6)).toFixed(2)}deg)`
      n.style.zIndex = String(100 - Math.round(a * 4)); const far = N >= LOOP ? Math.min(8, N / 2) : 8, o = a > far - .05 ? 0 : a > far - 1.6 ? (far - a) / 1.6 : 1; n.style.opacity = String(o); n.style.visibility = o ? 'visible' : 'hidden' })
  }
  const mod = (i: number) => { const N = items.length; return ((i % N) + N) % N }
  const go = (i: number, fast = false) => { const N = items.length, P = pos.current, loop = N >= LOOP; let t = loop ? i : Math.max(0, Math.min(N - 1, i)); if (loop) { t = mod(i); t += Math.round((P.p - t) / N) * N } setAt(mod(t)); gsap.killTweensOf(P); if (calm() || fast) { P.p = t; P.v = 0; paint(); return } const far = Math.abs(t - P.p); gsap.to(P, { p: t, duration: Math.min(1.1, .5 + far * .07), ease: 'power3.out', onUpdate: paint }); gsap.fromTo(P, { v: Math.max(-3, Math.min(3, (t - P.p) || P.v)) }, { v: 0, duration: 1.3, ease: 'elastic.out(1,.35)', onUpdate: paint, overwrite: false }) }
  useEffect(() => { const w = items.findIndex(i => worn.includes(i.id)); go(w >= 0 ? w : Math.min(2, items.length - 1), true); const r = new ResizeObserver(paint); r.observe(box.current!); return () => r.disconnect() }, [key])
  useGSAP(() => { if (calm()) return; const P = pos.current, t = P.p; gsap.fromTo(P, { p: t + 5 }, { p: t, duration: 1.3, ease: 'power3.out', onUpdate: paint, delay: .15 }) }, { scope: box })
  const pick = (i: number, el: HTMLElement) => { const it = items[i], on = worn.includes(it.id); if (i !== at) go(i); if (on && i !== at) return; if (!on) fly(el); onPick(it) }
  const down = (e: React.PointerEvent) => { if (e.button) return; gsap.killTweensOf(pos.current); drag.current = { x: e.clientX, p: pos.current.p, moved: false, lx: e.clientX, lt: e.timeStamp, v: 0 } }
  const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x; if (!d.moved && Math.abs(dx) < 6) return; if (!d.moved) { d.moved = true; box.current!.setPointerCapture(e.pointerId) } const dt = Math.max(1, e.timeStamp - d.lt); d.v = d.v * .6 + (e.clientX - d.lx) / dt * .4; d.lx = e.clientX; d.lt = e.timeStamp; const P = pos.current; P.p = items.length >= LOOP ? d.p - dx / 74 : Math.max(-.6, Math.min(items.length - .4, d.p - dx / 74)); P.v = Math.max(-4, Math.min(4, -d.v * 2.4)); paint(); const r = items.length >= LOOP ? mod(Math.round(P.p)) : Math.max(0, Math.min(items.length - 1, Math.round(P.p))); if (r !== at) setAt(r) }
  const up = () => { const d = drag.current; drag.current = null; if (d?.moved) { go(Math.round(pos.current.p - d.v * 2.6)); box.current!.dataset.drag = '1'; setTimeout(() => box.current && delete box.current.dataset.drag, 40) } }
  if (!items.length) return <p>No hay prendas en esta categoría.</p>
  const on = cur && worn.includes(cur.id)
  return <div className="rack">
    <div className="rk-stage" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) + 4) go(at + Math.sign(e.deltaX)) }}>
      <span className="rod" aria-hidden="true" />
      {items.map((i, n) => <button key={i.id} className={'rk' + (worn.includes(i.id) ? ' on' : '') + (HANG.has(i.cat) ? '' : ' flat')} aria-pressed={worn.includes(i.id)} aria-label={i.name} tabIndex={n === at ? 0 : -1} onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const k = n + (e.key === 'ArrowRight' ? 1 : -1), t = items.length >= LOOP ? mod(k) : Math.max(0, Math.min(items.length - 1, k)); go(t); (box.current!.querySelectorAll('.rk')[t] as HTMLElement).focus() } }} onClick={e => { if (box.current!.dataset.drag) return; pick(n, e.currentTarget) }}>{HANG.has(i.cat) && <Hook />}<Pic x={i} /></button>)}
    </div>
    {cur && <div className="rk-bar"><button className="ib" aria-label="Prenda anterior" disabled={items.length < LOOP && at === 0} onClick={() => go(at - 1)}><ChevronLeft size={20} /></button>
      <div className="rk-name"><b>{cur.name}</b><span>{at + 1} de {items.length}</span></div>
      <button className="ib" aria-label="Prenda siguiente" disabled={items.length < LOOP && at >= items.length - 1} onClick={() => go(at + 1)}><ChevronRight size={20} /></button>
      <button className={'btn sm' + (on ? '' : ' main')} onClick={() => pick(at, box.current!.querySelectorAll<HTMLElement>('.rk')[at])}>{on ? <X size={16} /> : <Plus size={16} />}{on ? 'Quitármela' : 'Ponérmela'}</button>
      <button className="btn sm" onClick={() => onOpen(cur, box.current!.querySelectorAll<HTMLElement>('.rk')[at])}><Maximize2 size={15} />Ficha</button></div>}
  </div>
}
