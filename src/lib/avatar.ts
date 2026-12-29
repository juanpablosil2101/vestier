import { canvas, ctx, loadImg, resize, toBlob } from './img'
import { rgbToLab, labRgb, labHex, toneFromLab, itaGroup, type Lab } from './color'
import { DEMO_PHOTOS } from './demo'
import type { FaceInfo, Photo, Pose } from './types'
/**
 * De selfie a cuerpo entero, dentro del dispositivo.
 * 1 leer el rostro (JSON) · 2 recortar pelo, cara y cuello · 3 llevarlo a la silueta con la escala de sus ojos y boca ·
 * 4 igualar el tono de piel del cuerpo · 5 generar postura y máscara para que la ropa caiga donde debe.
 */
type P = [number, number]
export interface Seg { w: number; h: number; a: Float32Array[] }
/** Ojos y boca de cada silueta, medidos con el mismo detector. */
const BASE: Record<string, { eyes: [P, P]; mouth: P }> = { a: { eyes: [[695, 219], [759, 225]], mouth: [720, 296] }, b: { eyes: [[486, 271], [551, 283]], mouth: [509, 348] } }
export interface Shot { src: HTMLCanvasElement; face: FaceInfo }
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const med = (A: number[]) => A.length ? A.sort((x, y) => x - y)[A.length >> 1] : 0
const r3 = (v: number) => +v.toFixed(4)

/** Lee la foto: cuadro del rostro, puntos, piel, pelo y calidad, en un JSON que viaja con la foto. */
export async function readFace(src: HTMLCanvasElement): Promise<FaceInfo> {
  const { liteFace } = await import('./lite'), f = await liteFace(src)
  if (!f) throw new Error('No encontré un rostro en la foto. Mira de frente, con el rostro completo y buena luz.')
  if (f.w < 56) throw new Error('El rostro se ve muy pequeño. Usa una foto más cercana o una de cuerpo entero.')
  const W = src.width, H = src.height, [a, b, n, m, ea, eb] = f.k, tilt = Math.atan2(b[1] - a[1], b[0] - a[0]), turn = Math.abs(n[0] - (a[0] + b[0]) / 2) / Math.hypot(b[0] - a[0], b[1] - a[1])
  const S = await segFace(src, f), px = ctx(S.crop).getImageData(0, 0, S.w, S.h).data, F: Lab[] = [], Q: Lab[] = []
  for (let i = 0; i < S.w * S.h; i++) { if (S.a[3][i] > .85) F.push(rgbToLab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])); else if (S.a[1][i] > .85) Q.push(rgbToLab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])) }
  if (F.length < 300) throw new Error('No distingo bien la piel del rostro. Repite la foto con luz de frente, sin contraluz.')
  F.sort((x, y) => x[0] - y[0]); const mid = F.slice(Math.floor(F.length * .3), Math.floor(F.length * .85)), L: Lab = [med(mid.map(x => x[0])), med(mid.map(x => x[1])), med(mid.map(x => x[2]))], hl: Lab | undefined = Q.length > 150 ? [med(Q.map(x => x[0])), med(Q.map(x => x[1])), med(Q.map(x => x[2]))] : undefined
  const tone = toneFromLab(L, hl?.[0], hl && labHex(hl)), light = L[0], spread = F[Math.floor(F.length * .9)][0] - F[Math.floor(F.length * .1)][0]
  // largo del pelo: hasta dónde baja respecto al mentón
  let low = 0; for (let y = 0; y < S.h; y++) { let c = 0; for (let x = 0; x < S.w; x++) if (S.a[1][y * S.w + x] > .6) c++; if (c > S.w * .04) low = y }
  const chin = (m[1] + (m[1] - (a[1] + b[1]) / 2) * .62 - S.y) / S.s * S.h, up = Math.hypot(b[0] - a[0], b[1] - a[1]) / W * S.w * W / S.s
  const cut = !hl ? 'sin pelo visible' : low > chin + up * .9 ? 'largo' : low > chin - up * .5 ? 'medio' : 'corto', notes: string[] = []
  if (turn > .28) notes.push('Estás un poco de lado. De frente se ve más natural.')
  if (light < 32) notes.push('La foto está oscura.'); if (light > 88) notes.push('La foto está muy iluminada.'); if (spread > 42) notes.push('Hay sombras fuertes en el rostro.')
  if (f.y - f.h * .55 < 0 && hl) notes.push('El pelo se corta arriba: aléjate un poco para verlo completo.')
  if (f.w < 160) notes.push('El rostro tiene poca resolución: acércate más.')
  const q = Math.round(100 * Math.max(.2, 1 - Math.min(.35, turn * .7) - (spread > 42 ? .15 : 0) - (light < 32 || light > 88 ? .2 : 0) - (f.w < 160 ? .15 : 0) - (f.y - f.h * .55 < 0 && hl ? .1 : 0)))
  const p = (v: P): P => [r3(v[0] / W), r3(v[1] / H)]
  return { v: 1, imagen: { ancho: W, alto: H }, marco: { x: r3(f.x / W), y: r3(f.y / H), ancho: r3(f.w / W), alto: r3(f.h / H) }, puntos: { ojos: [p(a), p(b)], nariz: p(n), boca: p(m), orejas: [p(ea), p(eb)] }, giro: +(tilt * 180 / Math.PI).toFixed(1), piel: { ...tone, tono: itaGroup(tone.ita) }, pelo: { hex: hl && labHex(hl), largo: cut }, calidad: { puntaje: q, confianza: +f.score.toFixed(2), avisos: notes }, silueta: 'a', contextura: 1 }
}
/** Segmenta solo la zona de la cabeza: el modelo trabaja a 256 px y así gana detalle en el pelo. */
async function segFace(src: HTMLCanvasElement, f: { x: number; y: number; w: number; h: number }) {
  const s = Math.max(f.w, f.h) * 2.7, x = f.x + f.w / 2 - s / 2, y = f.y + f.h * .5 - s * .47, c = canvas(512, 512), g = ctx(c); g.imageSmoothingQuality = 'high'
  // fuera de la foto se extiende el borde, para que el modelo no confunda negro con pelo
  g.drawImage(resize(src, 24), 0, 0, 512, 512); g.filter = 'none'; g.drawImage(src, -x * 512 / s, -y * 512 / s, src.width * 512 / s, src.height * 512 / s)
  if (import.meta.env.DEV) (globalThis as any).__roi = { x, y, s, W: src.width, H: src.height }
  const q = await (await import('./vision')).segment(c), small = canvas(q.w, q.h), h = ctx(small); h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, q.w, q.h)
  for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) { const X = x + (i + .5) / q.w * s, Y = y + (j + .5) / q.h * s; if (X < 0 || Y < 0 || X > src.width || Y > src.height) for (let k = 0; k < 6; k++) q.a[k][j * q.w + i] = k ? 0 : 1 }
  return { ...q, crop: small, x, y, s }
}
export async function compose({ src, face }: Shot): Promise<{ img: HTMLCanvasElement; mask: HTMLCanvasElement; pose: Pose }> {
  const demo = DEMO_PHOTOS.find(d => d.id === 'demo-' + face.silueta) ?? DEMO_PHOTOS[0], B = BASE[face.silueta] ?? BASE.a, W = demo.w, H = demo.h
  const [bi, mi] = await Promise.all([loadImg(demo.url!), loadImg(demo.maskUrl!)]), out = canvas(W, H), g = ctx(out); g.drawImage(bi, 0, 0, W, H); const mk = canvas(W, H), mg = ctx(mk); mg.imageSmoothingQuality = 'high'; mg.drawImage(mi, 0, 0, W, H)
  const D = g.getImageData(0, 0, W, H), d = D.data, M = mg.getImageData(0, 0, W, H).data
  const A = (v: P): P => [v[0] * src.width, v[1] * src.height], e0 = A(face.puntos.ojos[0]), e1 = A(face.puntos.ojos[1]), mo = A(face.puntos.boca), mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const em = mid(e0, e1), Bm = mid(...B.eyes), sB = (dist(...B.eyes) + dist(Bm, B.mouth)) / 2, sF = (dist(e0, e1) + dist(em, mo)) / 2, k = sB / sF * 1.03, rot = -Math.atan2(e1[1] - e0[1], e1[0] - e0[0]) + Math.atan2(B.eyes[1][1] - B.eyes[0][1], B.eyes[1][0] - B.eyes[0][0]) * .35, u = dist(...B.eyes), chinY = Bm[1] + dist(Bm, B.mouth) * 1.62
  // 1 · borrar la cabeza de la silueta: el fondo es liso, se rellena de lado a lado
  const x0 = Math.round(Bm[0] - u * 2.9), x1 = Math.round(Bm[0] + u * 2.9), y1 = Math.round(chinY + u * .25)
  for (let y = 0; y < y1; y++) { const l = (y * W + x0) * 4, r = (y * W + x1) * 4; for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4, neck = sm(chinY - u * .5, chinY - u * .1, y) * (1 - sm(u * .62, u * .86, Math.abs(x - B.mouth[0]))); if (neck > .99) continue; const t = (x - x0) / (x1 - x0), n = ((x * 37 + y * 17) % 5) - 2, m0 = M[i] / 255; const er = Math.max(m0 > .04 ? 1 : 0, y < chinY - u * .1 ? 1 : 0) * (1 - neck); for (let q = 0; q < 3; q++) d[i + q] = d[i + q] * (1 - er) + (d[l + q] * (1 - t) + d[r + q] * t + n * .5) * er } }
  // 2 · tono del cuerpo: se desplaza la piel de la silueta hasta la del rostro
  const skin: Lab[] = []; for (let y = Math.round(chinY + u * .4); y < H; y += 3) for (let x = 0; x < W; x += 3) { const i = (y * W + x) * 4; if (M[i + 1] > 235) skin.push(rgbToLab(d[i], d[i + 1], d[i + 2])) }
  const T: Lab = [face.piel.L, face.piel.a, face.piel.b], S0: Lab = [med(skin.map(s => s[0])), med(skin.map(s => s[1])), med(skin.map(s => s[2]))], dl = (T[0] - S0[0]) * .92, da = T[1] - S0[1], db = T[2] - S0[2]
  for (let i = 0; i < d.length; i += 4) { const near = i / 4 / W < chinY + u * 1.6, w0 = Math.max(M[i + 1] / 255, near ? M[i] / 255 : 0); if (w0 < .05) continue; const c = rgbToLab(d[i], d[i + 1], d[i + 2]), w = sm(.15, .7, w0) * sm(4, 11, Math.hypot(c[1], c[2])); if (w < .02) continue; const n = labRgb([Math.max(2, Math.min(97, c[0] + dl * w)), c[1] + da * w, c[2] + db * w]); d[i] = n[0]; d[i + 1] = n[1]; d[i + 2] = n[2] }
  g.putImageData(D, 0, 0)
  // 3 · recortar pelo, rostro y cuello
  const f = { x: face.marco.x * src.width, y: face.marco.y * src.height, w: face.marco.ancho * src.width, h: face.marco.alto * src.height }, Q = await segFace(src, f), al = canvas(Q.w, Q.h), ag = ctx(al), im = ag.createImageData(Q.w, Q.h), nk = ag.createImageData(Q.w, Q.h), toSeg = (p: P): P => [(p[0] - Q.x) / Q.s * Q.w, (p[1] - Q.y) / Q.s * Q.h], ms = toSeg(mo), es = toSeg(em), up = dist(ms, es), ch = ms[1] + up * .62
  const top = (face.relleno ?? 0) * src.height, ry = em[1] - top * .42, domeAt = (X: number, Y: number) => Y > top * 1.15 ? 1 : 1 - sm(.94, 1.02, Math.hypot((X - em[0]) / (f.w * .66), (Y - em[1]) / ry))
  for (let y = 0; y < Q.h; y++) for (let x = 0; x < Q.w; x++) { const i = y * Q.w + x, dx = Math.abs(x - es[0]) / up; const head = Q.a[1][i] + Q.a[3][i] + Q.a[5][i] * (dx < 1.5 && y < ch ? 1 : 0), Y0 = Q.y + (y + .5) / Q.h * Q.s, X0 = Q.x + (x + .5) / Q.w * Q.s, end = 1 - sm(src.height - f.h * .16, src.height - f.h * .01, Y0), neck = end * Q.a[2][i] * (dx < 1.05 ? 1 - sm(ch - up * .1, ch + up * .75, y) : 0), dome = face.relleno ? domeAt(X0, Y0) : 1; nk.data[i * 4 + 3] = 255 * sm(.42, .88, Math.min(1, head + neck)) * (head < .5 ? 1 : 0); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * dome * end * sm(.42, .88, head + (y < ch ? neck : 0)) * (Q.a[1][i] > .5 ? 1 - sm(ch + up * 1.9, ch + up * 2.5, y) : 1) }
  ag.putImageData(im, 0, 0); const nc = canvas(Q.w, Q.h); ctx(nc).putImageData(nk, 0, 0)
  const layer = canvas(W, H), lg = ctx(layer); lg.imageSmoothingQuality = 'high'; const place = (c: CanvasRenderingContext2D) => { c.translate(Bm[0], Bm[1]); c.rotate(rot); c.scale(k, k); c.translate(-em[0], -em[1]) }
  lg.save(); place(lg); lg.drawImage(k < .5 ? resize(src, Math.max(src.width, src.height) * Math.min(1, k * 2)) : src, 0, 0, src.width, src.height); lg.restore()
  const am = canvas(W, H), amg = ctx(am); amg.imageSmoothingQuality = 'high'; amg.save(); place(amg); amg.drawImage(al, Q.x, Q.y, Q.s, Q.s); amg.restore()
  // el cuello propio solo cubre el cuello de la silueta, nunca la camiseta
  const nm = canvas(W, H), ng = ctx(nm); ng.imageSmoothingQuality = 'high'; ng.save(); place(ng); ng.drawImage(nc, Q.x, Q.y, Q.s, Q.s); ng.restore()
  { const n = ng.getImageData(0, 0, W, H), q = amg.getImageData(0, 0, W, H); for (let i = 0; i < n.data.length; i += 4) { const v = n.data[i + 3]; if (!v) continue; const w = Math.max(q.data[i + 3], v * sm(.3, .9, Math.max(M[i], M[i + 1]) / 255)); q.data[i] = q.data[i + 1] = q.data[i + 2] = 255; q.data[i + 3] = w } amg.putImageData(q, 0, 0) }
  lg.globalCompositeOperation = 'destination-in'; lg.drawImage(am, 0, 0)
  // 4 · sombra del mentón sobre el cuello y montaje
  g.save(); const sh = g.createRadialGradient(B.mouth[0], chinY - u * .12, u * .2, B.mouth[0], chinY - u * .02, u * .95); sh.addColorStop(0, 'rgba(40,18,10,.34)'); sh.addColorStop(1, 'rgba(40,18,10,0)'); g.fillStyle = sh; g.beginPath(); g.ellipse(B.mouth[0], chinY + u * .1, u * .74, u * .62, 0, 0, 7); g.fill(); g.restore()
  g.drawImage(layer, 0, 0)
  // 5 · máscara (R cabeza, G piel) y postura
  const m2 = mg.getImageData(0, 0, W, H), a2 = amg.getImageData(0, 0, W, H).data; for (let i = 0; i < m2.data.length; i += 4) { const y = i / 4 / W; m2.data[i + 1] = Math.max(m2.data[i + 1], y > chinY - u * .5 ? m2.data[i] : 0); m2.data[i] = a2[i + 3]; m2.data[i + 2] = 0; m2.data[i + 3] = 255 } mg.putImageData(m2, 0, 0)
  const co = Math.cos(rot) * k, si = Math.sin(rot) * k, to = (p: P) => { const [x, y] = A(p), dx = x - em[0], dy = y - em[1]; return { x: r3((Bm[0] + dx * co - dy * si) / W), y: r3((Bm[1] + dx * si + dy * co) / H), v: 1 } }
  const pts = demo.pose.pts.map(q => ({ ...q })), [L, R] = [to(face.puntos.ojos[1]), to(face.puntos.ojos[0])]; pts[0] = to(face.puntos.nariz); for (const i of [1, 2, 3]) pts[i] = L; for (const i of [4, 5, 6]) pts[i] = R; pts[7] = to(face.puntos.orejas[1]); pts[8] = to(face.puntos.orejas[0]); const mm = to(face.puntos.boca), mw = u * .28 / W; pts[9] = { ...mm, x: mm.x + mw }; pts[10] = { ...mm, x: mm.x - mw }
  return stretch(out, mk, { pts }, face.contextura, (demo.pose.pts[11].x + demo.pose.pts[12].x) / 2, chinY / H, (demo.pose.pts[11].y + demo.pose.pts[12].y) / 2)
}
/** Contextura: ensancha o afina el cuerpo desde los hombros, sin tocar el rostro. */
function stretch(img: HTMLCanvasElement, mask: HTMLCanvasElement, pose: Pose, c: number, cx: number, y0: number, y1: number) {
  if (Math.abs(c - 1) < .005) return { img, mask, pose }
  const kx = (y: number) => 1 + (c - 1) * sm(y0, y1, y), run = (s: HTMLCanvasElement) => { const o = canvas(s.width, s.height), g = ctx(o); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0); for (let y = Math.floor(y0 * s.height); y < s.height; y++) { const k = kx(y / s.height); g.drawImage(s, 0, y, s.width, 1, cx * s.width * (1 - k), y, s.width * k, 1); if (k < 1) { const l = cx * s.width * (1 - k), r = cx * s.width * (1 - k) + s.width * k; g.drawImage(s, 0, y, 1, 1, 0, y, l + 1, 1); g.drawImage(s, s.width - 1, y, 1, 1, r - 1, y, s.width - r + 1, 1) } } return o }
  return { img: run(img), mask: run(mask), pose: { pts: pose.pts.map(p => ({ ...p, x: r3(cx + (p.x - cx) * kx(p.y)) })) } }
}
/** Recorte cuadrado del rostro, para miniaturas y para enviar a la IA solo lo necesario. */
export function faceCrop(src: HTMLCanvasElement, f: FaceInfo, size = 720) { const s = Math.max(f.marco.ancho * src.width, f.marco.alto * src.height) * 2.1, c = canvas(size, size), g = ctx(c), x = (f.marco.x + f.marco.ancho / 2) * src.width - s / 2, y = (f.marco.y + f.marco.alto * .46) * src.height - s / 2; g.fillStyle = '#d5dcdc'; g.fillRect(0, 0, size, size); g.imageSmoothingQuality = 'high'; g.drawImage(src, -x * size / s, -y * size / s, src.width * size / s, src.height * size / s); return c }
/** ¿La foto alcanza para vestirla directamente? Hacen falta hombros, cadera y rodillas dentro del cuadro. */
export const fullBody = (p: Pose | null) => !!p && [11, 12, 23, 24, 25, 26].every(i => p.pts[i].v > .5 && p.pts[i].y < 1 && p.pts[i].y > 0)
/** Si el encuadre corta el pelo, se completa la coronilla con el mismo pelo reflejado. */
export async function prepare(src: HTMLCanvasElement): Promise<Shot> {
  const face = await readFace(src); if (face.pelo.largo === 'sin pelo visible') return { src, face }
  const need = face.marco.alto * .56 - face.marco.y; if (need < .015) return { src, face }
  const pad = Math.round(Math.min(.24, need) * src.height), c = canvas(src.width, src.height + pad), g = ctx(c); g.save(); g.translate(0, pad); g.scale(1, -1); g.drawImage(src, 0, 0, src.width, pad, 0, 0, src.width, pad); g.restore(); g.drawImage(src, 0, pad)
  const f2 = await readFace(c); f2.relleno = +(pad / c.height).toFixed(4); f2.calidad.avisos = face.calidad.avisos; f2.calidad.puntaje = face.calidad.puntaje; return { src: c, face: f2 }
}
export async function saveAvatar(id: string, name: string, s: Shot): Promise<Photo> {
  const { putBlob, savePhoto } = await import('./store'), r = await compose(s)
  await putBlob(id, await toBlob(r.img, 'image/jpeg', .93)); await putBlob(id + ':mask', await toBlob(r.mask, 'image/png')); await putBlob(id + ':src', await toBlob(s.src, 'image/jpeg', .92))
  const p: Photo = { id, name, w: r.img.width, h: r.img.height, pose: r.pose, face: s.face, avatar: 'silueta', newBlob: true, updatedAt: 0 }; savePhoto(p); return p
}
