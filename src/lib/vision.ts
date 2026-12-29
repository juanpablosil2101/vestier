import { MODELS, MP_WASM } from './config'
import { canvas, ctx, resize } from './img'
import { rgbToLab, toneFromLab, labHex, type Lab } from './color'
import type { Pose, Tone } from './types'
import { hasWebGL2 } from './cpu'
import type { ImageSegmenter, PoseLandmarker } from '@mediapipe/tasks-vision'
/** Visión en el navegador (MediaPipe): las fotos no salen del dispositivo para esto. */
let gl: boolean | null = null
/** MediaPipe necesita WebGL2 hasta en modo CPU; sin él se usa LiteRT con los mismos modelos. */
const noGL = () => !(gl ??= hasWebGL2()) || new URLSearchParams(location.search).has('cpu')
let fs: Promise<any> | null = null, seg: Promise<ImageSegmenter> | null = null
const poses: Record<string, Promise<PoseLandmarker>> = {}
const lib = () => import('@mediapipe/tasks-vision')
const files = async () => { const m = await lib(); return fs ??= m.FilesetResolver.forVisionTasks(MP_WASM).catch(e => { fs = null; throw e }) }
const gpuFirst = async <T,>(f: (d: 'GPU' | 'CPU') => Promise<T>) => { try { return await f('GPU') } catch { return f('CPU') } }
export function poser(mode: 'IMAGE' | 'VIDEO') {
  return poses[mode] ??= (async () => { const m = await lib(), F = await files(); return gpuFirst(d => m.PoseLandmarker.createFromOptions(F, { baseOptions: { modelAssetPath: mode === 'IMAGE' ? MODELS.pose : MODELS.poseLite, delegate: d }, runningMode: mode, numPoses: 1 })) })().catch(e => { delete poses[mode]; throw e })
}
const segmenter = () => seg ??= (async () => { const m = await lib(), F = await files(); return gpuFirst(d => m.ImageSegmenter.createFromOptions(F, { baseOptions: { modelAssetPath: MODELS.selfie, delegate: d }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true })) })().catch(e => { seg = null; throw e })
export const toPose = (l: { x: number; y: number; visibility?: number }[]): Pose => ({ pts: l.map(p => ({ x: +p.x.toFixed(5), y: +p.y.toFixed(5), v: +(p.visibility ?? 1).toFixed(2) })) })

export async function detectPose(c: HTMLCanvasElement): Promise<Pose> {
  const none = 'No encontré a una persona en la foto. Usa una de cuerpo entero, de frente y con buena luz.'
  if (noGL()) { const p = await (await import('./lite')).litePose(c); if (!p) throw new Error(none); return p }
  const l = (await poser('IMAGE')).detect(c).landmarks[0]; if (!l) throw new Error(none)
  return toPose(l)
}
export const warm = (): Promise<unknown> => noGL() ? import('./lite') : poser('IMAGE')
/** Postura continua para el espejo en vivo. */
export async function videoPose(): Promise<(v: HTMLVideoElement) => Promise<Pose | null>> {
  if (noGL()) { const { litePose } = await import('./lite'); return v => litePose(v, true) }
  const P = await poser('VIDEO'); return async v => { const l = P.detectForVideo(v, performance.now()).landmarks[0]; return l ? toPose(l) : null }
}
export async function segment(c: HTMLCanvasElement): Promise<{ w: number; h: number; a: Float32Array[] }> {
  if (import.meta.env.DEV && (globalThis as any).__seg) return (globalThis as any).__seg(c)
  if (noGL()) return (await import('./lite')).liteSegment(c)
  const r = (await segmenter()).segment(c), m = r.confidenceMasks!, o = { w: m[0].width, h: m[0].height, a: m.map(x => x.getAsFloat32Array().slice()) }; r.close(); return o
}
/** Avisos concretos sobre la foto para que la medición sea buena. */
export function checkPose(p: Pose): string[] {
  const o: string[] = [], v = (i: number) => p.pts[i], inside = (i: number) => v(i).v > .4 && v(i).y < 1.01 && v(i).y > -.01
  if (!inside(27) || !inside(28)) o.push('No se ven los tobillos: el calzado y el largo del pantalón serán aproximados.')
  if (!inside(15) || !inside(16)) o.push('No se ven las dos manos: las mangas largas serán aproximadas.')
  const sw = Math.abs(v(11).x - v(12).x), T = Math.abs((v(23).y + v(24).y - v(11).y - v(12).y) / 2)
  if (sw < T * .38) o.push('Parece que estás de lado. De frente la ropa cae mejor.')
  for (const [e, s] of [[13, 11], [14, 12]]) if (Math.abs(v(e).x - v(s).x) < sw * .02) { o.push('Separa un poco los brazos del cuerpo para que las mangas se acomoden bien.'); break }
  return o
}
/** Máscara: R = cabeza (pelo y rostro), G = piel del cuerpo. */
export async function bodyMask(src: HTMLCanvasElement, pose?: Pose): Promise<HTMLCanvasElement> {
  // el modelo trabaja a 256 px: se analiza la zona de la cabeza y torso aparte para ganar detalle
  const paint = (q: { w: number; h: number; a: Float32Array[] }) => { const c = canvas(q.w, q.h), g = ctx(c), im = g.createImageData(q.w, q.h); for (let i = 0; i < q.w * q.h; i++) { im.data[i * 4] = Math.min(255, (q.a[1][i] + q.a[3][i]) * 255); im.data[i * 4 + 1] = q.a[2][i] * 255; im.data[i * 4 + 3] = 255 } g.putImageData(im, 0, 0); return c }
  const small = resize(src, 768), out = canvas(small.width, small.height), g = ctx(out); g.imageSmoothingQuality = 'high'
  g.drawImage(paint(await segment(small)), 0, 0, out.width, out.height)
  if (pose) {
    const n = pose.pts[0], sw = Math.abs(pose.pts[11].x - pose.pts[12].x) * src.width, s = Math.min(src.width, sw * 2.2), x = Math.max(0, Math.min(src.width - s, n.x * src.width - s / 2)), y = Math.max(0, n.y * src.height - s * .55), hh = Math.min(s, src.height - y)
    if (s > 60) { const c = canvas(512, 512 * hh / s); ctx(c).drawImage(src, x, y, s, hh, 0, 0, c.width, c.height); const k = out.width / src.width; g.drawImage(paint(await segment(c)), x * k, y * k, s * k, hh * k) }
  }
  return out
}
/** Tono de piel: mediana Lab de la piel del rostro sin brillos ni sombras. */
export async function skinTone(src: HTMLCanvasElement, white?: [number, number, number]): Promise<{ tone: Tone; warn: string[] }> {
  const c = resize(src, 768), { w, h, a } = await segment(c), face = a[3], hair = a[1]
  const px = ctx(resizeTo(c, w, h)).getImageData(0, 0, w, h).data, G = white ? white.map(v => Math.max(...white) / Math.max(40, v)) : [1, 1, 1]
  const F: Lab[] = [], H: Lab[] = []; let clip = 0
  for (let i = 0; i < w * h; i++) {
    const R = Math.min(255, px[i * 4] * G[0]), g = Math.min(255, px[i * 4 + 1] * G[1]), B = Math.min(255, px[i * 4 + 2] * G[2])
    if (face[i] > .85) { if (R > 250 && g > 245) clip++; F.push(rgbToLab(R, g, B)) } else if (hair[i] > .85) H.push(rgbToLab(R, g, B))
  }
  if (F.length < w * h * .012) throw new Error('No veo bien el rostro. Acércate, mira de frente y usa luz natural.')
  F.sort((a, b) => a[0] - b[0]); const cut = F.slice(Math.floor(F.length * .3), Math.floor(F.length * .85)), med = (A: Lab[], k: number) => A.map(l => l[k]).sort((a, b) => a - b)[A.length >> 1]
  const L: Lab = [med(cut, 0), med(cut, 1), med(cut, 2)], hl: Lab | undefined = H.length > 200 ? [med(H, 0), med(H, 1), med(H, 2)] : undefined
  const warn: string[] = [], spread = F[Math.floor(F.length * .9)][0] - F[Math.floor(F.length * .1)][0]
  if (spread > 38) warn.push('Hay sombras fuertes en el rostro; repítela con luz pareja, frente a una ventana.')
  if (clip > F.length * .04) warn.push('La foto está muy expuesta; aléjate un poco de la luz directa.')
  if (L[2] > 30 || L[1] > 26) warn.push('La luz se ve amarilla o rojiza. Usa el ajuste con papel blanco o luz de día.')
  return { tone: toneFromLab(L, hl?.[0], hl && labHex(hl)), warn }
}
const resizeTo = (s: HTMLCanvasElement, w: number, h: number) => { const c = canvas(w, h); ctx(c).drawImage(s, 0, 0, w, h); return c }
