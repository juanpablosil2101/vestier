import { LITE_WASM, MODELS } from './config'
import { canvas, ctx } from './img'
import type { Pose } from './types'
/** Respaldo sin GPU: los mismos modelos de MediaPipe ejecutados en el procesador con LiteRT.js. */
type LR = typeof import('@litertjs/core')
let rt: Promise<LR> | null = null
const models: Record<string, Promise<any>> = {}
const lib = () => rt ??= import('@litertjs/core').then(async m => { await m.loadLiteRt(LITE_WASM); return m }).catch(e => { rt = null; throw e })
const load = (u: string) => models[u] ??= lib().then(m => m.loadAndCompile(u, { accelerator: 'wasm' })).catch(e => { delete models[u]; throw e })
async function infer(url: string, px: Uint8ClampedArray, n: number, norm: (v: number) => number): Promise<{ d: Float32Array; s: number[] }[]> {
  const m = await lib(), M = await load(url), f = new Float32Array(n * n * 3); for (let i = 0, j = 0; i < px.length; i += 4) { f[j++] = norm(px[i]); f[j++] = norm(px[i + 1]); f[j++] = norm(px[i + 2]) }
  const t = new m.Tensor(f, [1, n, n, 3]), r = await M.run(t) as any[]; t.delete()
  return r.map(o => { const d = o.toTypedArray().slice() as Float32Array, s = [...(o.type?.layout?.dimensions ?? [])] as number[]; o.delete(); return { d, s } })
}
interface Roi { x: number; y: number; s: number; r: number }
const crop = (src: HTMLCanvasElement | HTMLVideoElement, R: Roi, n: number) => { const c = canvas(n, n), g = ctx(c); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); g.scale(n / R.s, n / R.s); g.rotate(-R.r); g.translate(-R.x, -R.y); g.drawImage(src, 0, 0); return g.getImageData(0, 0, n, n).data }
const sig = (v: number) => 1 / (1 + Math.exp(-v))
async function pass(src: HTMLCanvasElement | HTMLVideoElement, R: Roi) {
  const o = await infer(MODELS.poseLm, crop(src, R, 256), 256, v => v / 255), lm = o.find(x => x.d.length === 195)!.d, score = o.find(x => x.d.length === 1)!.d[0], co = Math.cos(R.r), si = Math.sin(R.r)
  const p = Array.from({ length: 35 }, (_, i) => { const dx = (lm[i * 5] / 256 - .5) * R.s, dy = (lm[i * 5 + 1] / 256 - .5) * R.s; return { x: R.x + dx * co - dy * si, y: R.y + dx * si + dy * co, v: sig(lm[i * 5 + 3]) } })
  const a = p[33], b = p[34]; return { p, score: score > 1 || score < 0 ? sig(score) : score, next: { x: a.x, y: a.y, s: Math.hypot(b.x - a.x, b.y - a.y) * 2.5, r: Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2 } as Roi }
}
let track: Roi | null = null
export async function litePose(src: HTMLCanvasElement | HTMLVideoElement, video = false): Promise<Pose | null> {
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width, h = src instanceof HTMLVideoElement ? src.videoHeight : src.height, M = Math.max(w, h)
  const seeds: Roi[] = video && track ? [track] : [{ x: w / 2, y: h / 2, s: M * 1.05, r: 0 }, ...(w > h * 1.15 ? [.3, .7].map(k => ({ x: w * k, y: h / 2, s: h * 1.1, r: 0 })) : []), { x: w / 2, y: h * .55, s: M * .8, r: 0 }]
  let best: Awaited<ReturnType<typeof pass>> | null = null
  for (const s of seeds) { let q = await pass(src, s); if (!video && q.score > .3) for (let i = 0; i < 2; i++) { const n = await pass(src, q.next); if (n.score < q.score * .7) break; q = n } if (!best || q.score > best.score) best = q; if (best.score > .85) break }
  track = best && best.score > .5 ? best.next : null
  return best && best.score > .5 ? { pts: best.p.slice(0, 33).map(p => ({ x: +(p.x / w).toFixed(5), y: +(p.y / h).toFixed(5), v: +p.v.toFixed(2) })) } : null
}
/** Segmentación multiclase: devuelve probabilidades por clase (fondo, pelo, piel cuerpo, piel rostro, ropa, otros). */
export async function liteSegment(src: HTMLCanvasElement): Promise<{ w: number; h: number; a: Float32Array[] }> {
  const n = 256, c = canvas(n, n); const g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, n, n)
  const o = (await infer(MODELS.selfie, g.getImageData(0, 0, n, n).data, n, v => v / 255)).find(x => x.d.length === n * n * 6)!, a = Array.from({ length: 6 }, () => new Float32Array(n * n))
  for (let i = 0; i < n * n; i++) { let m = -1e9, t = 0; for (let k = 0; k < 6; k++) m = Math.max(m, o.d[i * 6 + k]); for (let k = 0; k < 6; k++) t += a[k][i] = Math.exp(o.d[i * 6 + k] - m); for (let k = 0; k < 6; k++) a[k][i] /= t }
  return { w: n, h: n, a }
}
/** Rostro: cuadro y seis puntos (ojos, nariz, boca, orejas). Funciona de cerca, donde el modelo de postura no ve un cuerpo. */
export interface FaceBox { score: number; x: number; y: number; w: number; h: number; k: [number, number][] }
const ANCH = (() => { const a: [number, number][] = []; for (const [n, m] of [[16, 2], [8, 6]]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let q = 0; q < m; q++) a.push([(x + .5) / n, (y + .5) / n]); return a })()
export async function liteFace(src: HTMLCanvasElement): Promise<FaceBox | null> {
  const M = Math.max(src.width, src.height); let best: FaceBox | null = null
  for (const k of [1.05, 1.5, 2.2]) { // con margen alrededor: una selfie muy cercana llena el cuadro y el modelo la pierde
    const R = { x: src.width / 2, y: src.height / 2, s: M * k, r: 0 }, o = await infer(MODELS.face, crop(src, R, 128), 128, v => v / 127.5 - 1), b = o.find(t => t.d.length === 896 * 16)!.d, c = o.find(t => t.d.length === 896)!.d
    let t = 0; for (let i = 1; i < 896; i++) if (c[i] > c[t]) t = i
    // promedio ponderado de los cuadros que coinciden: puntos más estables que con uno solo
    const v = new Float32Array(16); let W = 0; const at = (i: number, j: number) => b[i * 16 + j] / 128 + (j < 2 || j > 3 ? ANCH[i][j % 2] : 0)
    for (let i = 0; i < 896; i++) { const s = sig(c[i]); if (s < .4 || Math.hypot(at(i, 0) - at(t, 0), at(i, 1) - at(t, 1)) > at(t, 2) * .35) continue; W += s; for (let j = 0; j < 16; j++) v[j] += at(i, j) * s }
    const score = sig(c[t]); if (!W || score < .5) continue
    const X = (u: number) => R.x + (u / W - .5) * R.s, Y = (u: number) => R.y + (u / W - .5) * R.s, w = v[2] / W * R.s, h = v[3] / W * R.s
    if (!best || score > best.score + .04) best = { score, x: X(v[0]) - w / 2, y: Y(v[1]) - h / 2, w, h, k: Array.from({ length: 6 }, (_, i) => [X(v[4 + i * 2]), Y(v[5 + i * 2])]) }
    if (best.score > .9) break
  }
  return best
}
