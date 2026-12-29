import { bodyMask, checkPose, detectPose } from './vision'
import { fullBody, prepare, saveAvatar, compose } from './avatar'
import { canvas, ctx, loadImg, open, toBlob } from './img'
import { getBlob, getState, patch, putBlob, savePhoto, saveProfile, uid } from './store'
import type { FaceInfo, Photo, Pose } from './types'
/** Una sola entrada para cualquier foto de persona: cuerpo entero se viste directo; selfie o medio cuerpo se vuelve avatar. */
export interface Got { photo: Photo; notes: string[]; kind: 'cuerpo' | 'selfie' }
const nextName = () => { const n = getState().photos.length; return n ? 'Persona ' + (n + 1) : 'Yo' }
export async function ingest(file: Blob | HTMLCanvasElement, say: (m: string) => void, replace?: Photo): Promise<Got> {
  let c = file instanceof HTMLCanvasElement ? file : (say('Abriendo la foto'), await open(file, 1600)); say('Buscando a la persona')
  let pose = await detectPose(c).catch(e => { if (/encontr/.test((e as Error).message)) return null; console.warn(e); return null })
  if (fullBody(pose)) {
    const t = frame(c, pose!); c = t.c; pose = t.pose
    say('Separando rostro, pelo y manos'); const mask = await bodyMask(c, pose!), id = replace?.id ?? uid()
    await putBlob(id, await toBlob(c, 'image/jpeg', .92)); await putBlob(id + ':mask', await toBlob(mask, 'image/png'))
    const photo: Photo = { ...replace, id, name: replace?.name ?? nextName(), w: c.width, h: c.height, pose: pose!, avatar: undefined, face: undefined, newBlob: true, updatedAt: 0 }; savePhoto(photo); return { photo, notes: checkPose(pose!), kind: 'cuerpo' }
  }
  say('Leyendo tu rostro'); const s = await prepare(c); const prev = replace?.face ?? getState().photos.find(p => p.face)?.face; if (prev) { s.face.silueta = prev.silueta; s.face.contextura = prev.contextura }
  say('Armando tu cuerpo entero'); const photo = await saveAvatar(replace?.id ?? uid(), replace?.name ?? nextName(), s); saveProfile({ tone: s.face.piel }); return { photo, notes: s.face.calidad.avisos, kind: 'selfie' }
}
/** Encuadre vertical centrado en la persona: una foto ancha o con mucho cuarto alrededor la dejaría pequeña. */
export function frame(c: HTMLCanvasElement, pose: Pose): { c: HTMLCanvasElement; pose: Pose } {
  const P = pose.pts.filter(p => p.v > .3), xs = P.map(p => p.x * c.width), ys = P.map(p => p.y * c.height), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), h = y1 - y0
  const top = Math.max(0, y0 - h * .14), bot = Math.min(c.height, y1 + h * .07), H = bot - top, W = Math.min(c.width, Math.max(H * .75, (x1 - x0) * 1.2)), cx = (x0 + x1) / 2, L = Math.max(0, Math.min(c.width - W, cx - W / 2))
  if (W > c.width * .94 && H > c.height * .94) return { c, pose }
  const o = canvas(W, H); ctx(o).drawImage(c, -L, -top); return { c: o, pose: { pts: pose.pts.map(p => ({ ...p, x: (p.x * c.width - L) / W, y: (p.y * c.height - top) / H })) } }
}
/** Cambia de persona en el espejo; las recomendaciones de color pasan a ser las suyas. */
export function choose(p: Photo) { patch({ photoId: p.id, demoPhoto: !!p.demo }); if (p.face) saveProfile({ tone: p.face.piel }) }
export async function sourceOf(p: Photo): Promise<HTMLCanvasElement | null> { const b = await getBlob(p.id + ':src'); return b ? open(b, 1700) : null }
/** Vuelve a montar el avatar con otra silueta o contextura. */
export async function rebuild(p: Photo, f: Partial<FaceInfo>) { const src = await sourceOf(p); if (!src || !p.face) throw new Error('La selfie original está en el otro dispositivo. Súbela de nuevo aquí para cambiar la silueta.'); return saveAvatar(p.id, p.name, { src, face: { ...p.face, ...f } }) }
/** Recibe la foto mejorada por la IA y la deja como cuerpo del espejo, con postura y máscara propias. */
export async function adoptAI(p: Photo, img: Blob, say: (m: string) => void): Promise<Photo> {
  const c = await open(img, 1600); say('Midiendo la foto mejorada'); const pose = await detectPose(c).catch(() => null), good = fullBody(pose) ? pose! : p.pose
  if (!fullBody(pose) && Math.abs(c.width / c.height - p.w / p.h) > .06) throw new Error('En esa imagen no veo el cuerpo entero. Pídele a Gemini que respete el encuadre de la lámina.')
  say('Separando rostro, pelo y manos'); const mask = await bodyMask(c, good); await putBlob(p.id, await toBlob(c, 'image/jpeg', .93)); await putBlob(p.id + ':mask', await toBlob(mask, 'image/png'))
  const n: Photo = { ...p, w: c.width, h: c.height, pose: good, avatar: 'ia', newBlob: true, updatedAt: 0 }; savePhoto(n); return n
}
/** Cuerpo natural gratis: la IA rehace el montaje con el retrato como guía y el rostro propio se conserva. */
export async function bodyAI(p: Photo, say: (m: string) => void): Promise<Photo> {
  const src = await sourceOf(p); if (!src || !p.face) throw new Error('La selfie original está en el otro dispositivo. Súbela de nuevo aquí para mejorarla.')
  const { faceCrop } = await import('./avatar'), { cuerpo } = await import('./vestir'), m = await toBlob((await compose({ src, face: p.face })).img, 'image/jpeg', .93)
  return adoptAI(p, await cuerpo(m, await toBlob(faceCrop(src, p.face, 768), 'image/jpeg', .93), p, say), say)
}
/** Lámina para la IA: montaje a la izquierda, rostro real a la derecha. */
export async function faceBoard(p: Photo): Promise<{ board: Blob; face: Blob }> {
  const src = await sourceOf(p); if (!src || !p.face) throw new Error('La selfie original está en el otro dispositivo. Súbela de nuevo aquí para mejorarla.')
  const { faceCrop } = await import('./avatar'), body = (await compose({ src, face: p.face })).img, f = faceCrop(src, p.face, 900), H = 1600, w = body.width * H / body.height, c = canvas(w + 20 + 900, H), g = ctx(c); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, H); g.drawImage(body, 0, 0, w, H); g.drawImage(f, w + 20, (H - 900) / 2)
  return { board: await toBlob(c, 'image/jpeg', .93), face: await toBlob(f, 'image/jpeg', .92) }
}
void loadImg
