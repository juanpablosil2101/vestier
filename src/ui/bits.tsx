import { useEffect, useRef, useState, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { X } from 'lucide-react'
import { urlOf } from '../lib/store'
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export function useUrl(x?: { id: string; url?: string; updatedAt?: number }) { const [u, s] = useState(x?.url ?? ''); useEffect(() => { let on = true; if (x) urlOf(x).then(v => on && s(v)); else s(''); return () => { on = false } }, [x?.id, x?.updatedAt, x?.url]); return u }
export const Pic = ({ x, alt = '', className }: { x: { id: string; url?: string; updatedAt?: number }; alt?: string; className?: string }) => { const u = useUrl(x); return u ? <img src={u} alt={alt} className={className} draggable={false} loading="lazy" /> : <span className={'ph ' + (className ?? '')} /> }

export function Sheet({ title, onClose, children, wide, guard }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; guard?: string }) {
  const r = useRef<HTMLDialogElement>(null), out = useRef(false), [ask, setAsk] = useState(false)
  const leave = () => guard && !ask ? setAsk(true) : onClose()
  useEffect(() => { const d = r.current!, back = document.activeElement as HTMLElement | null; d.showModal(); if (!calm()) gsap.from(d, { y: 40, opacity: 0, duration: .32, ease: 'power3.out', clearProps: 'all' }); return () => { d.close(); requestAnimationFrame(() => { if (!document.querySelector('dialog[open]')) (back?.isConnected ? back : document.querySelector<HTMLElement>('main'))?.focus({ preventScroll: true }) }) } }, [])
  return <dialog ref={r} className={'sheet' + (wide ? ' wide' : '')} aria-label={title} onCancel={e => { if (e.target !== e.currentTarget) return; e.preventDefault(); leave() }} onPointerDown={e => { out.current = e.target === r.current }} onClick={e => { if (e.target === r.current && out.current) leave() }}>
    <div className="sheet-in"><header><h2>{title}</h2><button className="ib" onClick={leave} aria-label="Cerrar"><X size={20} /></button></header>{ask && <div className="warn row" role="alert">{guard}<button className="btn sm" onClick={() => setAsk(false)}>Seguir aquí</button><button className="btn sm danger" onClick={onClose}>Descartar</button></div>}{children}</div>
  </dialog>
}
type T = { id: number; m: string; bad?: boolean }
let push: (t: T) => void = () => { }
export const toast = (m: string, bad = false) => push({ id: Math.random(), m, bad })
export const fail = (e: unknown) => { console.error(e); toast((e as Error)?.message || 'Algo no funcionó. Inténtalo otra vez.', true) }
export function Toasts() {
  const [l, s] = useState<T[]>([])
  useEffect(() => { push = t => { s(x => [...x.slice(-2), t]); setTimeout(() => s(x => x.filter(y => y.id !== t.id)), t.bad ? 7000 : 3200) } }, [])
  const box = useRef<HTMLDivElement>(null)
  // popover: se muestra también por encima de una ventana abierta
  useEffect(() => { const b = box.current; if (!b?.showPopover) return; if (b.matches(':popover-open')) b.hidePopover(); if (l.length) b.showPopover() }, [l])
  return <div ref={box} popover="manual" className="toasts" role="status" aria-live="polite">{l.map(t => <div key={t.id} className={t.bad ? 'toast bad' : 'toast'}>{t.m}</div>)}</div>
}
export const Chips = <V extends string | number>({ value, options, onPick, label }: { value?: V; options: { id: V; label: string }[]; onPick: (v: V) => void; label: string }) => <div className="chips" role="group" aria-label={label}>{options.map(o => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>{o.label}</button>)}</div>
export const FileBtn = ({ children, onFiles, multiple, capture, className = 'btn', accept = 'image/*' }: { children: ReactNode; onFiles: (f: File[]) => void; multiple?: boolean; capture?: 'user' | 'environment'; className?: string; accept?: string }) =>
  <label className={className}>{children}<input type="file" accept={accept} multiple={multiple} capture={capture} onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f) }} /></label>
