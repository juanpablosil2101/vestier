import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { RefreshCw, Shirt } from 'lucide-react'
import { VIEWS, type View } from '../lib/vestir'
import { calm } from './bits'
/** La foto real en el espejo: se inclina con el cursor y gira entre los ángulos ya revelados. */
export function Real({ u, view, ratio, busy, onView, onClose, onAgain }: { u: string; view: View; ratio: number; busy: boolean; onView?: (v: View) => void; onClose: () => void; onAgain?: () => void }) {
  const box = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), old = useRef<{ u: string; v: View } | null>(null), [prev, setPrev] = useState(''), at = (v: View) => VIEWS.findIndex(x => x.id === v), drag = useRef<number | null>(null)
  useEffect(() => {
    const o = old.current; old.current = { u, v: view }; if (calm()) return
    const c = card.current!, img = c.querySelector('.now')
    if (!o) { gsap.fromTo(img, { clipPath: 'inset(0% 0% 100% 0%)', scale: 1.05 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.15, ease: 'power3.inOut', clearProps: 'all' }); gsap.fromTo(c.querySelector('.beam'), { top: '0%', opacity: 1 }, { top: '100%', opacity: 0, duration: 1.15, ease: 'power3.inOut' }); return }
    if (o.u === u) return; const d = at(view) >= at(o.v) ? 1 : -1; setPrev(o.u)
    const t = gsap.timeline({ onComplete: () => setPrev('') }).fromTo(img, { rotationY: 70 * d, opacity: 0 }, { rotationY: 0, opacity: 1, duration: .6, ease: 'power3.out', clearProps: 'all' }, .12).fromTo('.real .was', { rotationY: 0, opacity: 1 }, { rotationY: -70 * d, opacity: 0, duration: .45, ease: 'power2.in' }, 0)
    return () => { t.progress(1) }
  }, [u])
  const tilt = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse' || calm()) return; const r = box.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; gsap.to(card.current, { rotationY: x * 9, rotationX: -y * 6, duration: .5, ease: 'power2.out', overwrite: 'auto' }); card.current!.style.setProperty('--gx', (x + .5) * 100 + '%') }
  const rest = () => gsap.to(card.current, { rotationY: 0, rotationX: 0, duration: .7, ease: 'power3.out', overwrite: 'auto' })
  const step = (d: number) => { const n = VIEWS[(at(view) + d + VIEWS.length) % VIEWS.length]; if (onView && !busy) onView(n.id) }
  return <div className="real" ref={box} style={{ aspectRatio: ratio }} onPointerMove={tilt} onPointerLeave={rest} onPointerDown={e => { drag.current = e.clientX }} onPointerUp={e => { const s = drag.current; drag.current = null; if (s != null && Math.abs(e.clientX - s) > 50) step(e.clientX < s ? 1 : -1) }}>
    <div className="real-card" ref={card}>{prev && <img className="was" src={prev} alt="" />}<img className="now" src={u} alt={'Foto generada con IA de tu look, ' + VIEWS[at(view)].label.toLowerCase()} draggable={false} /><i className="beam" /><i className="glare" /></div>
    <span className="tag">Generada con IA</span>
    <div className="real-top"><button className="ib" aria-label="Volver al espejo" title="Ver las prendas por separado" onClick={onClose}><Shirt size={19} /></button>{onAgain && <button className="ib" aria-label="Generar otra versión" title="Generar otra versión" disabled={busy} onClick={onAgain}><RefreshCw size={19} /></button>}</div>
    {onView && <div className="turn" role="group" aria-label="Girar">{VIEWS.map(v => <button key={v.id} aria-pressed={v.id === view} disabled={busy} onClick={() => onView(v.id)}>{v.label}</button>)}</div>}
  </div>
}
/** Mientras la IA trabaja: una línea de luz recorre el espejo y se ve el tiempo transcurrido. */
export function Working({ msg, ratio, onStop }: { msg: string; ratio: number; onStop: () => void }) {
  const [s, set] = useState(0); useEffect(() => { const t = setInterval(() => set(x => x + 1), 1000); return () => clearInterval(t) }, [])
  return <div className="working" style={{ aspectRatio: ratio }}><i /><div className="glass"><p role="status">{msg}</p><span>{s} s</span><button className="link" onClick={onStop}>Cancelar</button></div></div>
}
