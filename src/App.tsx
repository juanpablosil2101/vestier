import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { Cloud, CloudOff, Moon, Palette, Settings as Cog, Shirt, Sparkles, Sun, User } from 'lucide-react'
import type { Item } from './lib/types'
import { onStorageError, patch, remove, useStore, type View } from './lib/store'
import { connect, hasToken, resolveGone, sync } from './lib/drive'
import { AddItems, EditItem } from './ui/AddItems'
import { Detail, type Open } from './ui/Detail'
import { Scene } from './ui/Scene'
import { setTheme, useTheme } from './lib/theme'
import { Toasts, calm, fail, toast } from './ui/bits'
import { Fitting } from './views/Fitting'
import { Closet } from './views/Closet'
import { Combine } from './views/Combine'
import { Tone } from './views/Tone'
import { Settings } from './views/Settings'
const NAV: [View, string, typeof User][] = [['probador', 'Probador', User], ['armario', 'Armario', Shirt], ['combinar', 'Combinar', Sparkles], ['color', 'Mi color', Palette], ['ajustes', 'Ajustes', Cog]]
export default function App() {
  const view = useStore(s => s.view), account = useStore(s => s.account), drive = useStore(s => s.drive), gone = useStore(s => s.gone), [ask, setAsk] = useState(false), [add, setAdd] = useState<File[] | null>(null), [edit, setEdit] = useState<Item | null>(null), [open, setOpen] = useState<Open | null>(null), [drop, setDrop] = useState(false), root = useRef<HTMLDivElement>(null), seen = useRef(false), theme = useTheme()
  useGSAP(() => { // cambio de pantalla: el número sube desde su línea y los bloques entran en profundidad
    const pill = root.current!.querySelector<HTMLElement>('nav [aria-current]'), glow = root.current!.querySelector<HTMLElement>('nav .glow'); if (pill && glow) { const p = { x: pill.offsetLeft, y: pill.offsetTop, width: pill.offsetWidth, height: pill.offsetHeight }; seen.current && !calm() ? gsap.to(glow, { ...p, duration: .5, ease: 'back.out(1.4)' }) : gsap.set(glow, p) }
    if (!calm()) { const tl = gsap.timeline({ defaults: { ease: 'power3.out' } }); tl.from('main .hero h1, main .hero p', { y: 14, opacity: 0, duration: .4, stagger: .05, clearProps: 'transform,opacity,transformOrigin' }, 0).from('main .hero .big b, main .score .big b', { yPercent: 70, opacity: 0, duration: .6, ease: 'expo.out', clearProps: 'transform,opacity,transformOrigin' }, .02).from('main .block, main .callout', { y: 44, rotationX: -12, transformPerspective: 1000, transformOrigin: '50% 0', opacity: 0, duration: .6, stagger: { each: .045, amount: .3 }, clearProps: 'transform,opacity,transformOrigin' }, .04) }
    seen.current = true
  }, { scope: root, dependencies: [view] })
  useEffect(() => { const r = () => { const p = root.current?.querySelector<HTMLElement>('nav [aria-current]'), g = root.current?.querySelector<HTMLElement>('nav .glow'); if (p && g) gsap.set(g, { x: p.offsetLeft, y: p.offsetTop, width: p.offsetWidth, height: p.offsetHeight }) }; addEventListener('resize', r); document.fonts?.ready.then(r); return () => removeEventListener('resize', r) }, [])
  useEffect(() => { onStorageError(() => fail(new Error('No se pudo guardar en este dispositivo. Puede que falte espacio.'))) }, [])
  useEffect(() => { // arrastrar, soltar y pegar fotos en cualquier parte
    let n = 0; const has = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files')
    const en = (e: DragEvent) => { if (has(e)) { n++; setDrop(true) } }, le = () => { if (--n <= 0) { n = 0; setDrop(false) } }, ov = (e: DragEvent) => has(e) && e.preventDefault()
    const imgs = (f?: FileList | null) => [...(f ?? [])].filter(x => x.type.startsWith('image/'))
    const dr = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); n = 0; setDrop(false); const f = imgs(e.dataTransfer?.files); if (f.length && !document.querySelector('dialog[open]')) setAdd(f) }
    const pa = (e: ClipboardEvent) => { const f = imgs(e.clipboardData?.files); if (f.length && !document.querySelector('dialog[open]')) setAdd(f) }
    const vis = () => { if (document.visibilityState === 'visible' && hasToken()) sync() }
    addEventListener('dragenter', en); addEventListener('dragleave', le); addEventListener('dragover', ov); addEventListener('drop', dr); addEventListener('paste', pa); document.addEventListener('visibilitychange', vis)
    return () => { removeEventListener('dragenter', en); removeEventListener('dragleave', le); removeEventListener('dragover', ov); removeEventListener('drop', dr); removeEventListener('paste', pa); document.removeEventListener('visibilitychange', vis) }
  }, [])
  const on = account !== 'local' && drive !== 'off' && drive !== 'error', P = { onAdd: () => setAdd([]), onEdit: setEdit, onOpen: setOpen }
  return <div className="app" ref={root}>
    <Scene />
    <header className="top"><a className="word" href="./" onClick={e => { e.preventDefault(); patch({ view: 'probador' }) }}>Vestier</a>
      <nav aria-label="Secciones"><i className="glow" aria-hidden="true" />{NAV.map(([id, l, I]) => <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => { patch({ view: id }); scrollTo({ top: 0 }) }}><I size={21} /><span>{l}</span></button>)}</nav>
      <div className="acts"><button className="pill" onClick={() => setTheme(theme === 'claro' ? 'oscuro' : 'claro')} aria-label={theme === 'claro' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}>{theme === 'claro' ? <Moon size={18} /> : <Sun size={18} />}<span>{theme === 'claro' ? 'Oscuro' : 'Claro'}</span></button>
      <button className={'cloud pill' + (on ? ' on' : '')} onClick={() => { if (on) return patch({ view: 'ajustes' }); connect().then(() => toast('Drive conectado'), fail) }}>{on ? <Cloud size={18} /> : <CloudOff size={18} />}<span>{drive === 'sync' ? 'Sincronizando' : on ? 'En tu Drive' : account === 'local' ? 'Conectar Drive' : 'Reconectar Drive'}</span></button></div></header>
    {gone && <div className="banner glass" role="alert"><p>{gone.reduce((a, g) => a + g.ids.length, 0)} archivos de Vestier ya no están en tu Drive. No borré nada aquí.</p><button className="btn sm" onClick={() => resolveGone(true)}>Volver a subirlos</button><button className="btn sm danger" onClick={() => ask ? (setAsk(false), resolveGone(false)) : setAsk(true)}>{ask ? 'Sí, borrarlos de aquí' : 'Borrarlos también aquí'}</button></div>}
    <main key={account} tabIndex={-1}>{view === 'probador' ? <Fitting {...P} /> : view === 'armario' ? <Closet {...P} /> : view === 'combinar' ? <Combine /> : view === 'color' ? <Tone /> : <Settings />}</main>
    {drop && <div className="dropz">Suelta las fotos de tu ropa</div>}
    {add && <AddItems first={add} onClose={() => setAdd(null)} />}
    {open && <Detail open={open} onClose={() => setOpen(null)} onEdit={setEdit} />}
    {edit && <EditItem item={edit} onClose={() => setEdit(null)} onDelete={() => { remove('items', edit.id); setEdit(null); toast('Prenda borrada') }} />}
    <Toasts />
  </div>
}
