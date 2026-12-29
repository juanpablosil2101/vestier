import { canvas, ctx, resize } from './img'
import { hue, chroma, rgbToLab } from './color'
import type { Cat } from './types'
/** Recorte de prenda. 1) si ya trae transparencia, se respeta; 2) fondo liso: relleno desde los bordes en Lab; 3) fondo complejo: BiRefNet (IA en el navegador). */
export interface Cut { cv: HTMLCanvasElement; how: 'alfa' | 'liso' | 'ia'; quality: number }
export function edgeStats(c: HTMLCanvasElement) {
  const s = resize(c, 200), { width: w, height: h } = s, d = ctx(s).getImageData(0, 0, w, h).data, P: number[][] = []; let clear = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 3 || y < 3 || x >= w - 3 || y >= h - 3) { const i = (y * w + x) * 4; if (d[i + 3] < 20) clear++; P.push(rgbToLab(d[i], d[i + 1], d[i + 2])) }
  const med = [0, 1, 2].map(k => P.map(p => p[k]).sort((a, b) => a - b)[P.length >> 1])
  const dist = P.map(p => Math.hypot((p[0] - med[0]) * .7, p[1] - med[1], p[2] - med[2])).sort((a, b) => a - b)
  return { med, spread: dist[Math.floor(dist.length * .85)], clear: clear / P.length }
}
/** Relleno desde el borde con tolerancia local: soporta degradados suaves de luz. */
export function floodCut(src: HTMLCanvasElement, tol = 12): HTMLCanvasElement {
  const { width: w, height: h } = src, out = canvas(w, h), g = ctx(out); g.drawImage(src, 0, 0)
  const im = g.getImageData(0, 0, w, h), d = im.data, N = w * h, lab = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) { const l = rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); lab[i * 3] = l[0] * .7; lab[i * 3 + 1] = l[1]; lab[i * 3 + 2] = l[2] }
  const { med } = edgeStats(src), M = [med[0] * .7, med[1], med[2]], bg = new Uint8Array(N), q = new Int32Array(N); let a = 0, b = 0
  const push = (i: number) => { if (!bg[i]) { bg[i] = 1; q[b++] = i } }
  const dm = (i: number) => Math.hypot(lab[i * 3] - M[0], lab[i * 3 + 1] - M[1], lab[i * 3 + 2] - M[2])
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (dm(y * w + x) < tol * 2.2) push(y * w + x)
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (dm(y * w + x) < tol * 2.2) push(y * w + x)
  while (a < b) {
    const i = q[a++], x = i % w, y = (i / w) | 0
    for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || bg[j]) continue
      const step = Math.hypot(lab[i * 3] - lab[j * 3], lab[i * 3 + 1] - lab[j * 3 + 1], lab[i * 3 + 2] - lab[j * 3 + 2])
      if (step < tol * .42 && dm(j) < tol * 2.4 || dm(j) < tol * .8) push(j)
    }
  }
  const al = close(bg, w, h, Math.max(2, Math.round(Math.max(w, h) * .0055)))
  apply(im, feather(al, w, h)); g.putImageData(im, 0, 0); return out
}
/** Cierre morfológico: tapa filtraciones finas (costuras, cierres) sin unir las mangas al torso. */
function close(bg: Uint8Array, w: number, h: number, r: number): Float32Array {
  const pass = (a: Uint8Array, want: number) => { // want=1 dilata la prenda, want=0 la erosiona
    const t = new Uint8Array(a.length), o = new Uint8Array(a.length)
    const line = (src: Uint8Array, dst: Uint8Array, s0: number, st: number, n: number) => { let far = -1e9; for (let i = 0; i < n; i++) { if (src[s0 + i * st] === want) far = i; dst[s0 + i * st] = i - far <= r ? want : 1 - want } far = 1e9; for (let i = n - 1; i >= 0; i--) { if (src[s0 + i * st] === want) far = i; if (far - i <= r) dst[s0 + i * st] = want } }
    for (let y = 0; y < h; y++) line(a, t, y * w, 1, w); for (let x = 0; x < w; x++) line(t, o, x, w, h); return o
  }
  const f = new Uint8Array(bg.length); for (let i = 0; i < f.length; i++) f[i] = bg[i] ? 0 : 1
  const c = pass(pass(f, 1), 0), out = new Float32Array(f.length); for (let i = 0; i < f.length; i++) out[i] = f[i] || c[i] ? 1 : 0; return out
}
function feather(a: Float32Array, w: number, h: number) { const t = new Float32Array(a.length), o = new Float32Array(a.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (a[i] * 2 + a[x ? i - 1 : i] + a[x < w - 1 ? i + 1 : i]) / 4 } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i] = Math.max(0, Math.min(1, ((t[i] * 2 + t[y ? i - w : i] + t[y < h - 1 ? i + w : i]) / 4 - .35) / .6)) } return o }
const apply = (im: ImageData, a: Float32Array) => { for (let i = 0; i < a.length; i++) im.data[i * 4 + 3] = Math.min(im.data[i * 4 + 3], a[i] * 255) }
/** Quita motas y recorta al contenido. */
export function trim(src: HTMLCanvasElement, minFrac = .012): { cv: HTMLCanvasElement; cover: number } {
  const { width: w, height: h } = src, g = ctx(src), im = g.getImageData(0, 0, w, h), d = im.data, N = w * h, id = new Int32Array(N).fill(-1), q = new Int32Array(N), sz: number[] = []
  for (let s = 0; s < N; s++) { if (id[s] >= 0 || d[s * 4 + 3] < 90) continue; const k = sz.length; let a = 0, b = 0; q[b++] = s; id[s] = k; while (a < b) { const i = q[a++], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < N - w ? i + w : -1]) if (j >= 0 && id[j] < 0 && d[j * 4 + 3] >= 90) { id[j] = k; q[b++] = j } } sz.push(b) }
  const big = Math.max(0, ...sz), ok = sz.map(s => s > big * .06 && s > N * minFrac * .2)
  let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0
  for (let i = 0; i < N; i++) {
    if (id[i] >= 0 ? !ok[id[i]] : d[i * 4 + 3] > 0 && ![i - 1, i + 1, i - w, i + w].some(j => j >= 0 && j < N && id[j] >= 0 && ok[id[j]])) { d[i * 4 + 3] = 0; continue }
    if (id[i] >= 0) { n++; const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (!n) return { cv: src, cover: 0 }
  g.putImageData(im, 0, 0); const p = 3, X = Math.max(0, x0 - p), Y = Math.max(0, y0 - p), W = Math.min(w, x1 + p) - X, H = Math.min(h, y1 + p) - Y
  const o = canvas(W, H); ctx(o).drawImage(src, X, Y, W, H, 0, 0, W, H); return { cv: o, cover: n / N }
}
export const hasGPU = () => 'gpu' in navigator
let wk: Worker | null = null
export function aiCut(src: HTMLCanvasElement, onP?: (p: number, msg: string) => void): Promise<HTMLCanvasElement> {
  const w = wk ??= new Worker(new URL('./cut.worker.ts', import.meta.url), { type: 'module' })
  return new Promise((ok, no) => {
    const done = () => { w.removeEventListener('message', on); w.removeEventListener('error', er) }, er = (e: ErrorEvent) => { done(); w.terminate(); wk = null; no(new Error(e.message || 'El recortador se cerró.')) }
    const on = (e: MessageEvent) => { const { a, p, m, e: x } = e.data; if (x) { done(); return no(new Error(x)) } if (!a) return onP?.(p, m); done(); const out = canvas(src.width, src.height), g = ctx(out); g.drawImage(src, 0, 0); const D = g.getImageData(0, 0, out.width, out.height); for (let i = 0; i < a.length; i++) D.data[i * 4 + 3] = a[i]; g.putImageData(D, 0, 0); ok(out) }
    w.addEventListener('message', on); w.addEventListener('error', er)
    const d = ctx(src).getImageData(0, 0, src.width, src.height).data; w.postMessage({ d, w: src.width, h: src.height })
  })
}
export async function autoCut(src: HTMLCanvasElement, tol = 12): Promise<Cut> {
  const e = edgeStats(src)
  if (e.clear > .5) return { ...trim2(src), how: 'alfa' }
  const t = trim2(floodCut(src, tol)); return { ...t, how: 'liso', quality: e.spread > 16 ? Math.min(t.quality, .3) : t.quality }
}
const trim2 = (c: HTMLCanvasElement) => { const t = trim(c); return { cv: t.cv, quality: t.cover < .03 || t.cover > .9 ? .1 : Math.min(1, t.cover * 5) } }

/** Primera suposición de categoría a partir de la silueta. La persona la confirma. */
export function guessCat(c: HTMLCanvasElement): Cat {
  const s = resize(c, 160), { width: w, height: h } = s, d = ctx(s).getImageData(0, 0, w, h).data, on = (x: number, y: number) => d[(y * w + x) * 4 + 3] > 110
  const runs = (y: number) => { let n = 0, p = false, t = 0; for (let x = 0; x < w; x++) { const v = on(x, y); if (v) t++; if (v && !p) n++; p = v } return [n, t / w] as const }
  const r = h / w, low = [.7, .78, .86].map(f => runs(Math.floor(h * f))), two = low.filter(x => x[0] === 2).length, three = low.filter(x => x[0] >= 3).length
  let fill = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 110) fill++; fill /= w * h
  if (r < .22) return 'cinturon'
  if (r < .5) return 'gafas'
  if (two >= 2 && r > 1.15) return 'pantalon'
  if (three || (runs(Math.floor(h * .3))[1] > .55 && r > .75 && r < 1.5 && low[1][1] < .85 && fill > .5)) return 'top'
  if (r > 1.75) return low[1][1] > runs(Math.floor(h * .1))[1] * 1.15 ? 'vestido' : 'pantalon'
  if (r > 1.2) return 'falda'
  if (r < .85) return two >= 1 || fill < .7 ? 'calzado' : 'gorra'
  return 'top'
}
export { hue, chroma }
