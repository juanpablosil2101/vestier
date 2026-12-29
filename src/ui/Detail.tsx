import { useEffect, useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { SplitText } from 'gsap/SplitText'
import { ChevronLeft, ChevronRight, Pencil, X } from 'lucide-react'
import { catLabel, type Item } from '../lib/types'
import { allItems, findItem, getState, patch, useStore } from '../lib/store'
import { toggle, wearAll } from '../lib/wear'
import { suggest } from '../lib/outfits'
import { flatter } from '../lib/color'
import { FORMAL, WARM } from './AddItems'
import { Pic, calm, toast } from './bits'
gsap.registerPlugin(SplitText)
export interface Open { id: string; list: Item[]; from?: HTMLElement | null }
/** Ficha a pantalla completa: la prenda crece desde donde estaba, su nombre pasa detrás y entran los datos. */
export function Detail({ open, onClose, onEdit }: { open: Open; onClose: () => void; onEdit: (i: Item) => void }) {
  const s = useStore(x => x), dlg = useRef<HTMLDialogElement>(null), pic = useRef<HTMLDivElement>(null), [id, setId] = useState(open.id), first = useRef(true), dir = useRef(1), L = open.list, n = Math.max(0, L.findIndex(i => i.id === id)), it = findItem(s, id) ?? L[n], on = s.worn.includes(id), busy = useRef(false)
  const mates = useMemo(() => { const all = allItems(s).filter(i => i.owned || i.id === id), occ = it.formal >= 4 ? 'oficina' : it.formal <= 1 ? 'deporte' : 'diario', r = suggest(all, { occ, temp: [28, 23, 17, 9][it.warmth] ?? 20, anchor: id, profile: s.profile }, 3); return r }, [id, s.items, s.profile, s.hideDemo])
  const tone = s.profile.tone && ['top', 'capa', 'vestido', 'bufanda', 'collar', 'gorra'].includes(it.cat) ? Math.round(flatter(it.colors[0].hex, s.profile.tone) * 100) : null
  useEffect(() => { const d = dlg.current!, back = document.activeElement as HTMLElement | null; d.showModal(); return () => { d.close(); if (back?.isConnected) back.focus({ preventScroll: true }) } }, [])
  useGSAP(() => {
    if (calm()) return; const st = SplitText.create('.fi-word', { type: 'words,chars', aria: 'none' }), tl = gsap.timeline()
    if (first.current) {
      first.current = false; const a = open.from?.isConnected ? (open.from.querySelector('img') ?? open.from).getBoundingClientRect() : null, b = pic.current!.getBoundingClientRect()
      tl.from('.fi-bg', { opacity: 0, duration: .4 }, 0)
      if (a?.width) tl.from(pic.current, { x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2, scale: a.height / b.height, rotation: -4, duration: .85, ease: 'expo.out' }, 0); else tl.from(pic.current, { y: 60, scale: .8, opacity: 0, duration: .7, ease: 'expo.out' }, 0)
      tl.from('.fi-card', { x: 60, opacity: 0, duration: .6, ease: 'power3.out', clearProps: 'transform,opacity' }, .22)
    } else tl.fromTo(pic.current, { rotationY: dir.current * 92, transformPerspective: 1100 }, { rotationY: 0, duration: .55, ease: 'back.out(1.5)' }, 0).from('.fi-card > *', { x: 18, opacity: 0, duration: .35, stagger: .035, ease: 'power2.out', clearProps: 'all' }, .1)
    tl.from(st.chars, { yPercent: 110, opacity: 0, duration: .7, stagger: .022, ease: 'expo.out' }, .08)
    return () => st.revert()
  }, { scope: dlg, dependencies: [id], revertOnUpdate: true })
  const leave = () => { if (calm()) return onClose(); gsap.timeline({ onComplete: onClose }).to(pic.current, { y: 30, scale: .86, opacity: 0, duration: .24, ease: 'power2.in' }, 0).to('.fi-card,.fi-word,.fi-bg', { opacity: 0, duration: .24 }, 0) }
  const step = (k: number) => { const t = L[(n + k + L.length) % L.length]; if (!t || t.id === id || busy.current) return; dir.current = k; if (calm()) return setId(t.id); busy.current = true; gsap.to(pic.current, { rotationY: -k * 92, transformPerspective: 1100, duration: .22, ease: 'power2.in', onComplete: () => { busy.current = false; setId(t.id) } }) }
  const tilt = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse' || calm() || busy.current) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; gsap.to(pic.current!.firstElementChild, { rotationY: x * 22, rotationX: -y * 14, transformPerspective: 1100, duration: .6, ease: 'power3.out', overwrite: 'auto' }) }
  const word = it.name.split(' ')[0]
  return <dialog ref={dlg} className="ficha" aria-label={'Ficha: ' + it.name} onCancel={e => { e.preventDefault(); leave() }} onPointerMove={tilt} onKeyDown={e => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }}>
    <div className="fi-bg" style={{ '--g': it.colors[0].hex } as React.CSSProperties} />
    <div className="fi-word" aria-hidden="true" key={id} style={{ fontSize: `min(${(152 / Math.max(5, word.length)).toFixed(1)}vw,62vh)` }}>{word}</div>
    <div className="fi-pic" ref={pic}><div className="fi-in"><Pic x={it} alt={it.name} /></div></div>
    <button className="ib fi-x" onClick={leave} aria-label="Cerrar ficha"><X size={22} /></button>
    {L.length > 1 && <div className="fi-nav glass"><button className="ib" onClick={() => step(-1)} aria-label="Anterior"><ChevronLeft size={20} /></button><span>{n + 1} de {L.length}</span><button className="ib" onClick={() => step(1)} aria-label="Siguiente"><ChevronRight size={20} /></button></div>}
    <div className="fi-side"><div className="fi-card glass">
      <h2>{it.name}</h2>
      <div className="row dots">{it.colors.map(c => <span key={c.hex}><i style={{ background: c.hex }} />{c.name}</span>)}</div>
      <dl className="three"><div><dt>Tipo</dt><dd>{catLabel(it.cat)}</dd></div><div><dt>Estilo</dt><dd>{FORMAL.find(f => f.id === it.formal)?.label}</dd></div><div><dt>Abrigo</dt><dd>{WARM.find(w => w.id === it.warmth)?.label}</dd></div></dl>
      {tone != null && <p className="meter"><span>Con tu tono de piel</span><b>{tone} de 100</b><i style={{ '--v': tone / 100 } as React.CSSProperties} /></p>}
      <div className="row"><button className="btn main" onClick={() => { toggle(it); toast(on ? 'Te la quitaste' : 'Puesta en el espejo'); if (!on) { patch({ view: 'probador' }); leave() } }}>{on ? 'Quitármela' : 'Probármela'}</button>{!it.demo && <button className="btn" onClick={() => { onClose(); onEdit(it) }}><Pencil size={16} />Editar</button>}</div>
      {mates.length > 0 && <><h3>Combínala así</h3><div className="mates">{mates.map((o, k) => <button key={k} aria-label={'Probarme: ' + o.ids.map(x => findItem(getState(), x)?.name).join(', ')} onClick={() => { wearAll(o.ids); patch({ view: 'probador' }); leave() }}>{o.ids.filter(x => x !== id).slice(0, 4).map(x => { const q = findItem(s, x); return q && <Pic key={x} x={q} /> })}</button>)}</div></>}
    </div></div>
  </dialog>
}
