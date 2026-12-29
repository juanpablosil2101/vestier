import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { gsap } from 'gsap'
import { Mirror } from '../lib/gl'
import { Mirror2D, hasWebGL2, type Layer2 as Layer } from '../lib/cpu'
import { analyze, body, dress, pxPerCm, type Body, type Keys } from '../lib/fit'
import { ctx, loadImg, resize, toBlob } from '../lib/img'
import { ADJ0, LAYER, type Adj, type Item, type Photo } from '../lib/types'
import { currentPhoto, findItem, getBlob, getState, patch, putBlob, urlOf, useStore } from '../lib/store'
import { wornItems } from '../lib/wear'
import { Curtain, type CurtainApi } from './Curtain'
import { calm, fail } from './bits'
export interface StageApi { snap: () => Promise<Blob>; person: () => Promise<Blob>; curtain: CurtainApi | null }
interface Entry { layer: Layer; keys: Keys; item: Item; ver: number }
const cache = new Map<string, Promise<{ img: HTMLImageElement; keys: Keys }>>()
/** Silueta y textura de cada prenda, calculadas una sola vez por versión. */
const prep = (i: Item) => { const k = i.id + ':' + i.updatedAt + ':' + i.cat; let p = cache.get(k); if (!p) { p = (async () => { const img = await loadImg(await urlOf(i)), c = resize(img, 280); return { img, keys: analyze(ctx(c).getImageData(0, 0, c.width, c.height).data, c.width, c.height, i.cat) } })(); p.catch(() => cache.delete(k)); cache.set(k, p) } return p }

/** Encuentro entre prendas: lo de abajo no asoma por los hombros de la capa ni por los costados de la camiseta. */
function settle(e: Entry, b: Body) {
  const s = getState(), on = s.worn.map(w => findItem(s, w)).filter((x): x is Item => !!x), c = e.item.cat, capa = on.some(i => i.cat === 'capa'), over = capa || on.some(i => i.cat === 'top' && !i.tucked)
  if (c === 'vestido' && capa) { const y0 = b.sc[1] + b.sw * .06; for (const { pos } of e.layer.parts) for (let i = 1; i < pos.length; i += 2) if (pos[i] < y0) pos[i] = y0 }
  if ((c === 'pantalon' || c === 'falda') && over) for (const { pos } of e.layer.parts) for (let i = 0; i < pos.length; i += 2) { const t = Math.max(0, Math.min(1, (b.hc[1] + b.T * .16 - pos[i + 1]) / (b.T * .3))), k = t * t * (3 - 2 * t) * .2; pos[i] += (b.hc[0] - pos[i]) * k }
}
export function Stage({ ref, sel, onSel, live, onLiveError }: { ref?: Ref<StageApi>; sel: string | null; onSel: (id: string | null) => void; live: boolean; onLiveError: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null), cur = useRef<CurtainApi>(null)
  const M = useRef<any>(null) as React.RefObject<Mirror2D | null>, B = useRef<Body | null>(null), E = useRef(new Map<string, Entry>()), dirty = useRef(true), src = useRef<HTMLCanvasElement | null>(null)
  const photo = useStore(currentPhoto), worn = useStore(s => s.worn), items = useStore(s => s.items), adj = useStore(s => s.adj), h = useStore(s => s.profile.heightCm)
  const [ratio, setRatio] = useState(photo.w / photo.h), [busy, setBusy] = useState(true), [err, setErr] = useState('')
  const liveRef = useRef(live); liveRef.current = live
  const place = (e: Entry) => {
    const b = B.current, m = M.current; if (!b || !m) return
    const a = liveRef.current ? undefined : getState().adj[currentPhoto(getState()).id + ':' + e.item.id]
    const under = e.item.cat === 'top' && getState().worn.some(w => findItem(getState(), w)?.cat === 'capa') // debajo de una capa no debe asomar en hombros ni costados
    e.layer.parts = dress(e.keys, b, e.item.cat, { cm: e.item.widthCm, ppc: pxPerCm(b, getState().profile.heightCm), ease: under ? .9 : 1 }, under || a ? { ...(a ?? ADJ0), dx: (a?.dx ?? 0) * m.W, dy: (a?.dy ?? 0) * m.W + (under ? b.sw * .05 : 0) } : undefined)
    settle(e, b); dirty.current = true
  }
  useEffect(() => { // arranque y bucle de dibujo (solo pinta si algo cambió)
    try { M.current = (hasWebGL2() && !new URLSearchParams(location.search).has('cpu') ? new Mirror(cv.current!) : new Mirror2D(cv.current!)) as Mirror2D } catch (e) { setErr((e as Error).message); return }
    const tick = () => { if (dirty.current) { dirty.current = false; M.current!.render() } }
    gsap.ticker.add(tick)
    const lost = (e: Event) => { e.preventDefault(); setErr('El espejo se quedó sin memoria gráfica. Recarga la página.') }; cv.current!.addEventListener('webglcontextlost', lost)
    return () => { gsap.ticker.remove(tick); E.current.forEach(e => gsap.killTweensOf(e.layer)); E.current.clear() }
  }, [])
  useEffect(() => { // foto
    const m = M.current; if (!m || live) return; let on = true; setBusy(true); const swap = !!m.photo
    ;(async () => {
      if (swap) await cur.current?.close(); if (!on) return
      const im = await loadImg(await urlOf(photo)), c = resize(im, 1500); if (!on) return
      src.current = c; m.size(c.width, c.height); setRatio(c.width / c.height)
      m.free(m.photo); m.photo = m.tex(c); m.hasMask = false
      const b = B.current = body(photo.pose, c.width, c.height); m.bodyZones(b); E.current.forEach(place); dirty.current = true; setBusy(false); if (swap) cur.current?.open()
      const mb = photo.maskUrl ? photo.maskUrl : await getBlob(photo.id + ':mask').then(x => x && URL.createObjectURL(x))
      let mask: HTMLImageElement | HTMLCanvasElement | undefined = mb ? await loadImg(mb) : undefined
      if (!mask) { const v = await import('../lib/vision'); const k = await v.bodyMask(c, photo.pose); mask = k; putBlob(photo.id + ':mask', await toBlob(k, 'image/png')) }
      if (!on) return; m.free(m.mask); m.mask = m.tex(mask); m.hasMask = true; dirty.current = true
    })().catch(e => { if (on) { setBusy(false); if (swap) cur.current?.open(); fail(e) } })
    return () => { on = false }
  }, [photo.id, photo.updatedAt, live])
  useEffect(() => { // ponerse y quitarse prendas
    const m = M.current; if (!m) return; const want = new Map(worn.map(w => findItem(getState(), w)).filter((x): x is Item => !!x).map(i => [i.id, i]))
    E.current.forEach((e, id) => {
      const i = want.get(id); if (i && i.updatedAt === e.ver) return
      E.current.delete(id); gsap.killTweensOf(e.layer)
      gsap.to(e.layer, { p: .0, a: 0, duration: calm() ? 0 : .32, ease: 'power2.in', onUpdate: () => { dirty.current = true }, onComplete: () => { m.layers = m.layers.filter((l: Layer) => l !== e.layer); m.free(e.layer.tex); dirty.current = true } })
    })
    let n = 0
    want.forEach(async (i, id) => {
      if (E.current.has(id)) return; const wait = n++ * .09
      try {
        const { img, keys } = await prep(i); if (!getState().worn.includes(id) || E.current.has(id)) return
        const e: Entry = { item: i, keys, ver: i.updatedAt, layer: { id, tex: m.tex(img), parts: [], p: 0, a: 1, order: i.cat === 'top' && i.tucked ? 1.5 : LAYER[i.cat] } }
        E.current.set(id, e); place(e); m.layers.push(e.layer)
        gsap.to(e.layer, { p: 1, duration: calm() ? 0 : 1.05, delay: calm() ? 0 : wait, ease: 'none', onUpdate: () => { dirty.current = true }, onComplete: () => { dirty.current = true } })
      } catch (x) { fail(x) }
    })
  }, [worn, items])
  useEffect(() => { E.current.forEach(place) }, [adj, h, photo.id, worn])
  useEffect(() => { // espejo en vivo
    if (!live) return; const m = M.current!, v = document.createElement('video'); v.playsInline = true; v.muted = true; let on = true, st: MediaStream | undefined, raf = 0; setBusy(true)
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador no permite usar la cámara aquí.')
      st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 1280 } }, audio: false }).catch(() => { throw new Error('No hay permiso para usar la cámara. Actívalo en el candado de la barra de direcciones.') })
      if (!on) return st.getTracks().forEach(t => t.stop())
      v.srcObject = st; await v.play(); const P = await (await import('../lib/vision')).videoPose(); if (!on) return
      m.size(v.videoWidth, v.videoHeight); setRatio(v.videoWidth / v.videoHeight); m.free(m.photo); m.photo = m.tex(v, undefined, false); m.hasMask = false; m.live = true; setBusy(false)
      let sm: { x: number; y: number; v: number }[] | null = null, last = -1
      const loop = async () => {
        if (!on) return; if (v.currentTime === last) { raf = requestAnimationFrame(loop); return } last = v.currentTime
        const pose = await P(v).catch(() => null); if (!on) return
        m.photo = m.tex(v, m.photo, false)
        if (pose) { const p = pose.pts; sm = sm ? p.map((q, i) => { const o = sm![i], k = Math.min(.85, .28 + Math.hypot(q.x - o.x, q.y - o.y) * 14); return { x: o.x + (q.x - o.x) * k, y: o.y + (q.y - o.y) * k, v: q.v } }) : p; B.current = body({ pts: sm }, m.W, m.H); E.current.forEach(place) }
        m.layers.forEach(y => { y.a = pose ? 1 : 0 }); dirty.current = true; raf = requestAnimationFrame(loop)
      }; loop()
    })().catch(e => { if (on) { fail(e); onLiveError() } })
    return () => { on = false; cancelAnimationFrame(raf); st?.getTracks().forEach(t => t.stop()); m.live = false; m.layers.forEach(y => { y.a = 1 }) }
  }, [live])
  useImperativeHandle(ref, () => ({ snap: () => M.current!.blob(), person: () => toBlob(resize(src.current!, 1280), 'image/jpeg', .92), curtain: { open: () => cur.current!.open(), close: () => cur.current!.close() } }), [])

  /* ---- mover, girar y escalar con uno o dos dedos ---- */
  const pts = useRef(new Map<number, [number, number]>()), g = useRef<{ id: string; a: Adj; c: [number, number]; d: number; r: number; moved: boolean } | null>(null)
  const loc = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * M.current!.W, (e.clientY - r.top) / r.height * M.current!.H] }
  const hit = (p: [number, number]) => { const L = [...E.current.values()].sort((a, b) => b.layer.order - a.layer.order); return L.find(e => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const last = e.layer.parts[e.layer.parts.length - 1]; if (!last) return false; for (const { pos } of e.keys.kind === 'legs' ? e.layer.parts : [last]) for (let i = 0; i < pos.length; i += 2) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]) } return p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 })?.item.id ?? null }
  const base = () => { const q = [...pts.current.values()], c: [number, number] = [q.reduce((a, b) => a + b[0], 0) / q.length, q.reduce((a, b) => a + b[1], 0) / q.length]; return { c, d: q[1] ? Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) : 0, r: q[1] ? Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) : 0 } }
  const begin = (id: string) => { g.current = { id, a: getState().adj[photo.id + ':' + id] ?? ADJ0, ...base(), moved: g.current?.moved ?? false } }
  const down = (e: React.PointerEvent) => { if (live) return; const p = loc(e), id = pts.current.size ? sel : hit(p); if (!pts.current.size && id !== sel) { onSel(id); if (!id) return } if (!id) return; cv.current!.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, p); begin(id) }
  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId) || !g.current) return; pts.current.set(e.pointerId, loc(e)); const n = base(), o = g.current, W = M.current!.W
    if (!o.moved && Math.hypot(n.c[0] - o.c[0], n.c[1] - o.c[1]) < W * .008 && pts.current.size < 2) return; o.moved = true
    setAdj(photo.id, o.id, { ...o.a, dx: o.a.dx + (n.c[0] - o.c[0]) / W, dy: o.a.dy + (n.c[1] - o.c[1]) / W, s: o.d && n.d ? clamp(o.a.s * n.d / o.d) : o.a.s, r: o.d && n.d ? o.a.r + n.r - o.r : o.a.r })
  }
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size && g.current) begin(g.current.id); else g.current = null }
  const names = wornItems(getState()).map(i => i.name).join(', ')
  return <div className={'mirror' + (live ? ' live' : '')} ref={wrap} style={{ aspectRatio: ratio }}>
    <canvas ref={cv} role="img" aria-label={names ? 'Tu espejo con: ' + names : 'Tu espejo sin prendas'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: sel ? 'none' : 'pan-y' }} />
    {busy && <div className="mirror-msg">{live ? 'Abriendo la cámara' : 'Preparando el espejo'}</div>}
    {err && <div className="mirror-msg">{err}</div>}
    <Curtain ref={cur} />
  </div>
}
const clamp = (v: number) => Math.max(.4, Math.min(2.4, v))
export const setAdj = (photo: string, item: string, a: Adj | null) => patch(s => { const n = { ...s.adj }; if (a) n[photo + ':' + item] = a; else delete n[photo + ':' + item]; return { adj: n } })
export type { Photo }

/** Completa una foto generada con lo que ese servicio no viste (calzado y accesorios), usando la misma postura. */
export async function overlay(b: Blob, photo: Photo, items: Item[]): Promise<Blob> {
  if (!items.length) return b
  const u = URL.createObjectURL(b), im = await loadImg(u), c = resize(im, 1600), cv = document.createElement('canvas'), m = new Mirror2D(cv), B = body(photo.pose, c.width, c.height); URL.revokeObjectURL(u)
  m.size(c.width, c.height); m.photo = c
  for (const i of items) { const { img, keys } = await prep(i); m.layers.push({ id: i.id, tex: img, p: 1, a: 1, order: LAYER[i.cat], parts: dress(keys, B, i.cat, {}, scaled(getState().adj[photo.id + ':' + i.id], c.width)) }) }
  return m.blob()
}
const scaled = (a: Adj | undefined, W: number) => a && { ...a, dx: a.dx * W, dy: a.dy * W }
