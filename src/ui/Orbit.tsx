import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import type { Item } from '../lib/types'
import { Pic, calm } from './bits'
/** Prendas flotando en órbita. Gira sola, se arrastra y abre la ficha al tocar. */
export function Orbit({ items, onOpen }: { items: Item[]; onOpen: (i: Item, from: HTMLElement) => void }) {
  const box = useRef<HTMLDivElement>(null), S = useRef({ r: 0, sp: 1, on: true, drag: null as null | { x: number; r: number; moved: boolean; v: number; lx: number } }), key = items.map(i => i.id).join()
  useEffect(() => {
    const el = box.current!, s = S.current, N = el.querySelectorAll<HTMLElement>('.ob'), n = N.length; let shown = true, t = 0
    const paint = () => { const W = el.clientWidth, R = Math.min(W * .36, 330); N.forEach((b, i) => { const a = i / n * Math.PI * 2 + s.r, z = Math.cos(a), x = Math.sin(a) * R, k = (z + 1) / 2; b.style.transform = `translate3d(${x.toFixed(1)}px,${(Math.sin(t * 1.1 + i * 1.7) * 7 - k * 6).toFixed(1)}px,${(z * 170).toFixed(1)}px) rotateY(${(Math.sin(a) * 24).toFixed(1)}deg) rotateZ(${(Math.sin(t * .8 + i) * 1.6).toFixed(2)}deg)`; b.style.zIndex = String(Math.round(k * 100)); b.style.opacity = (.42 + k * .58).toFixed(2) }) }
    const io = new IntersectionObserver(e => { shown = e[0].isIntersecting }); io.observe(el); paint()
    if (calm()) return () => io.disconnect()
    const tick = (_: number, d: number) => { if (!shown || document.hidden) return; const f = Math.min(50, d) / 1000; t += f; if (!s.drag) s.r += f * .24 * s.sp; paint() }
    gsap.fromTo(s, { r: s.r - 2.2 }, { r: s.r, duration: 1.4, ease: 'power3.out' }); gsap.ticker.add(tick)
    return () => { io.disconnect(); gsap.ticker.remove(tick); gsap.killTweensOf(s) }
  }, [key])
  const s = S.current, slow = (v: number) => { if (!calm()) gsap.to(s, { sp: v, duration: .5, overwrite: 'auto' }) }
  return <div className="orbit" ref={box} onPointerEnter={() => slow(.15)} onPointerLeave={() => slow(1)}
    onPointerDown={e => { gsap.killTweensOf(s); s.drag = { x: e.clientX, r: s.r, moved: false, v: 0, lx: e.clientX } }}
    onPointerMove={e => { const d = s.drag; if (!d) return; if (!d.moved && Math.abs(e.clientX - d.x) < 6) return; if (!d.moved) { d.moved = true; box.current!.setPointerCapture(e.pointerId) } d.v = e.clientX - d.lx; d.lx = e.clientX; s.r = d.r + (e.clientX - d.x) / 190 }}
    onPointerUp={() => { const d = s.drag; s.drag = null; if (d?.moved) { box.current!.dataset.drag = '1'; setTimeout(() => box.current && delete box.current.dataset.drag, 40); gsap.to(s, { r: s.r + d.v / 22, sp: .4, duration: 1.1, ease: 'power3.out' }) } else slow(.4) }} onPointerCancel={() => { s.drag = null }}>
    {items.map(i => <button key={i.id} className="ob" aria-label={'Ver ficha de ' + i.name} onClick={e => { if (!box.current!.dataset.drag) onOpen(i, e.currentTarget) }}><Pic x={i} /></button>)}
  </div>
}
