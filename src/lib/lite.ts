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
