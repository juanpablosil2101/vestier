import { del, get, set } from 'idb-keyval'
import { SPACES } from './config'
import { canvas, ctx, loadImg, open, toBlob } from './img'
import { delBlob, getBlob, getState, handle, putBlob, secret, urlOf } from './store'
import type { Cat, Item, Photo } from './types'
/**
 * Espejo real: una IA vuelve a fotografiar a la persona con todas sus prendas puestas, en una sola pasada.
 * Usa los espacios oficiales de Black Forest Labs en Hugging Face: gratis, con cupo diario y con un filtro
 * de contenido que ni la app ni la persona pueden apagar. El rostro se recupera de la foto original.
 */
export type View = 'frente' | 'tres' | 'lado' | 'espalda'
export const VIEWS: { id: View; label: string }[] = [{ id: 'frente', label: 'Frente' }, { id: 'tres', label: 'Tres cuartos' }, { id: 'lado', label: 'Perfil' }, { id: 'espalda', label: 'Espalda' }]
type Say = (m: string) => void
/** Permiso por cuenta: el de una persona no vale para la otra en el mismo dispositivo. */
export const agreed = () => secret.get('permiso_ia') === '1'
export const agree = (v: boolean) => secret.set('permiso_ia', v ? '1' : '')

/* ---------- servicio ---------- */
/** La clave gratuita de Gemini no genera imágenes: se recuerda para no volver a intentarlo a ciegas. */
const broke = (v?: boolean) => { try { if (v !== undefined) v ? localStorage.setItem('vestier_sin_saldo', '1') : localStorage.removeItem('vestier_sin_saldo'); return localStorage.getItem('vestier_sin_saldo') === '1' } catch { return false } }
/** Con qué se genera: FLUX con la cuenta gratuita de Hugging Face, o Gemini con la clave propia. */
export const engine = (): 'flux' | 'gemini' | null => import.meta.env.DEV && (globalThis as any).__edit || secret.get('hf') ? 'flux' : secret.get('gkey') && !broke() ? 'gemini' : null
/** Comprueba el token y lo guarda solo en este dispositivo. */
export async function connect(tk: string): Promise<string> {
  if (!/^hf_\w{20,}$/.test(tk)) throw new Error('El token empieza por hf_ y se copia completo.')
  const r = await fetch('https://huggingface.co/api/whoami-v2', { headers: { Authorization: 'Bearer ' + tk } }).catch(() => null); if (r?.status === 401) throw new Error('Hugging Face no reconoce ese token. Cópialo de nuevo.')
  secret.set('hf', tk); return r?.ok ? (await r.json()).name ?? '' : ''
}
/** Fotos que quedan hoy, si el servicio lo informa. */
export async function left(): Promise<string> {
  const tk = secret.get('hf'); if (!tk) return ''
  try { const j = await (await fetch('https://huggingface.co/api/spaces/zero-gpu/quota', { headers: { Authorization: 'Bearer ' + tk } })).json(); return typeof j.runs?.remaining === 'number' ? `Te quedan ${j.runs.remaining} fotos hoy.` : typeof j.current === 'number' ? `Te quedan ${Math.max(0, Math.round(j.current))} s de cómputo hoy.` : '' } catch { return '' }
}
class Stop extends Error { constructor(m: string, public next = false) { super(m) } }
const QUOTA = 'Se agotó el cupo gratuito de hoy. Vuelve mañana o abre «Otras formas» y usa tu app de Gemini.'
function why(e: any): Stop {
  const m = String(e?.message ?? e?.detail ?? e ?? ''); console.warn('Espejo real:', m)
  if (/quota|runs limit|exceeded|ran out|running out/i.test(m)) { const q = m.match(/(\d+)s requested vs\.? (\d+)s left/i), t = m.match(/try again in (\d+:\d+)/i); return new Stop(QUOTA + (q ? ` Esta foto pide ${q[1]} s y te quedan ${q[2]} s.` : '') + (t ? ` Se renueva en ${t[1]} horas.` : ''), true) }
  if (/moderat|flag|safety|nsfw|content policy|not allowed|violat/i.test(m)) return new Stop('El filtro de contenido del servicio no aceptó la foto. Usa una con ropa deportiva ceñida, no en ropa interior, y con el cuerpo de frente.')
  return new Stop('El servicio gratuito no respondió. Inténtalo en un minuto.', true)
}
const r16 = (v: number) => Math.max(256, Math.round(v / 16) * 16)
/** La galería del servicio solo acepta archivos con nombre y tipo de imagen. */
async function send(root: string, refs: Blob[], tk: string) {
  const f = new FormData(); refs.forEach((b, i) => f.append('files', new File([b], `ref-${i}.jpg`, { type: 'image/jpeg' })))
  const r = await fetch(root + '/upload', { method: 'POST', body: f, headers: tk ? { Authorization: 'Bearer ' + tk } : {} }); if (!r.ok) throw new Error('subida ' + r.status)
  return (await r.json() as string[]).map((path, i) => ({ path, url: `${root}/file=${path}`, orig_name: `ref-${i}.jpg`, mime_type: 'image/jpeg', meta: { _type: 'gradio.FileData' } }))
}
/** Una edición con varias imágenes de referencia. Si el primer espacio falla, prueba el segundo. */
export async function edit(prompt: string, refs: Blob[], ratio: number, say: Say, seed = 7): Promise<Blob> {
  const fake = import.meta.env.DEV && (globalThis as any).__edit; if (fake) return fake(prompt, refs)
  if (engine() === 'gemini') { say('Gemini está tomando la foto'); try { return await (await import('./gemini')).picture(prompt, refs) } catch (e) { if (/saldo/.test((e as Error).message)) { broke(true); throw new Stop('Tu clave de Gemini es gratuita y no genera imágenes. Abre «Otras formas»: puedes usar tu app de Gemini o conectar el espejo real.') } throw e } }
  if (!engine()) throw new Stop('Conecta un motor en «Otras formas» para generar la foto.')
  const { Client } = await import('@gradio/client'), tk = secret.get('hf'); let last = new Stop('')
  for (const S of SPACES) try {
    say('Abriendo el espejo'); const app = await Client.connect(S.id, { events: ['data', 'status'], ...(tk ? { token: tk } : {}) } as object)
    const H = Math.min(S.max, S.max / ratio), dims = { width: r16(H * ratio), height: r16(H) }
    say('Enviando tus prendas'); const imgs = await send(app.config!.root + (app.config!.api_prefix ?? ''), refs, tk)
    const job = app.submit(S.api, { prompt, input_images: imgs.map(image => ({ image, caption: null })), mode_choice: S.mode, seed, randomize_seed: false, ...dims, num_inference_steps: S.steps, guidance_scale: 1, prompt_upsampling: S.upsample })
    const limit = setTimeout(() => job.cancel(), 200000)
    try {
      for await (const e of job as AsyncIterable<any>) {
        if (e.type === 'status') { if (e.stage === 'error') throw new Error(e.message || 'error'); say(e.stage === 'pending' && e.position > 0 ? `En fila: ${e.position} antes que tú` : 'Acomodando la ropa a tu cuerpo') }
        if (e.type === 'data') { const o = e.data?.[0], u = o?.url ?? o?.image?.url; if (!u) throw new Error('sin imagen'); say('Revelando la foto'); return await (await fetch(u)).blob() }
      }
      throw new Error('sin respuesta')
    } finally { clearTimeout(limit) }
  } catch (e) { const w = e instanceof Stop ? e : why(e); if (!last.message || w.message.startsWith(QUOTA)) last = w; if (!w.next) throw w }
  throw last
}

/* ---------- instrucciones ---------- */
const EN: Record<Cat, string> = { top: 'top', capa: 'outer layer, worn open or closed as shown, over the top', pantalon: 'trousers', falda: 'skirt', vestido: 'dress', calzado: 'pair of shoes, one on each foot', gorra: 'cap, on the head', gafas: 'glasses, on the face', bolso: 'bag, carried naturally', cinturon: 'belt, at the waist', reloj: 'watch, on the left wrist', collar: 'necklace', bufanda: 'scarf, around the neck' }
const ORDER: Cat[] = ['vestido', 'top', 'capa', 'pantalon', 'falda', 'cinturon', 'calzado', 'gorra', 'gafas', 'bufanda', 'collar', 'bolso', 'reloj']
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
export const pickItems = (items: Item[]) => [...items].sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat)).slice(0, 8)
export function dressPrompt(items: Item[], montage: boolean): string {
  const has = (...c: Cat[]) => items.some(i => c.includes(i.cat)), list = items.map((i, n) => `the ${ORD[n + 1]} image is a ${EN[i.cat]} ("${i.name}")`).join('; ')
  const keep = [!has('top', 'capa', 'vestido') && 'the current top', !has('pantalon', 'falda', 'vestido') && 'the current trousers', !has('calzado') && 'the feet as they are'].filter(Boolean).join(', ')
  return `Photorealistic edit of the first image, a full-body photo of an adult person. Dress this same person in all of these real garments at once: ${list}. Completely remove the clothes they are wearing where a new garment goes; none of the old grey base layer may show at the neck, sleeves, waist or ankles.
The garments are this person's own size and fit them properly: shoulder seams sit on the shoulders, fabric wraps around the chest, waist, hips, arms and legs, sleeves follow the arms and end at the wrists, trousers sit at the natural waist and break at the shoe. Show natural folds, tension creases, fabric weight and soft contact shadows. Nothing looks flat, pasted, oversized or floating.
Copy the exact color, pattern, texture, buttons, collar, pockets, cut and length of every garment.${keep ? ` Keep ${keep}.` : ''}
Keep identical: face, expression, hair, skin tone, body shape and proportions, pose, hands, background, framing, scale and light.${montage ? ' The head was composited onto the body: join neck, hair and shoulders naturally without changing the face.' : ''} Full body from head to feet, sharp, like a real mirror photo.`
}
const TURN: Record<Exclude<View, 'frente'>, string> = {
  tres: 'turned about 45 degrees to their right, three-quarter view',
  lado: 'turned 90 degrees, standing in a clean side profile',
  espalda: 'turned around, seen from directly behind, back of the head and back of the outfit visible',
}
export const turnPrompt = (v: Exclude<View, 'frente'>) => `The first image is a full-body photo of an adult person wearing an outfit. Photograph the very same person in the same place a moment later, ${TURN[v]}. Same outfit with exactly the same garments, colors, patterns, lengths and shoes, same hair, skin tone, height and body proportions, relaxed upright posture. Same background, camera distance, framing and light. Full body from head to feet, photorealistic, one single person.`
export const bodyPrompt = (build: number) => `The first image is a rough composite: the head of an adult person placed on a mannequin body with a grey t-shirt and grey trousers. The second image is the real portrait of that same person. Turn the first image into one natural full-body studio photo of the person in the portrait: same face, features, hair, beard and glasses as the portrait, realistic head size in proportion to the shoulders, about one head to seven and a half of total height, natural neck, matching skin tone on face, arms and hands. ${build < .97 ? 'Slim build.' : build > 1.1 ? 'Large build.' : build > 1.04 ? 'Broad build.' : 'Average build.'} Keep the plain close-fitting grey t-shirt and close-fitting grey trousers, the upright frontal pose with arms slightly away from the body, the light plain background and the full-body framing from head to feet. Do not beautify, slim or rejuvenate.`

/* ---------- prendas y rostro ---------- */
/** Cada prenda va sobre blanco y pequeña: menos cupo y mejor lectura de la forma. */
export async function flat(i: Item, max = 480): Promise<Blob> { const im = await loadImg(await urlOf(i)), k = Math.min(1.6, max / Math.max(im.width, im.height)), c = canvas(im.width * k + 32, im.height * k + 32), g = ctx(c); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 16, 16, im.width * k, im.height * k); return toBlob(c, 'image/jpeg', .93) }
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
type P2 = [number, number]
/** Pasos: hallar el rostro en ambas fotos, alinear por ojos y boca, igualar la luz y fundir solo el óvalo interior. */
export async function lockFace(orig: Blob, out: Blob, ph: Photo, items: Item[]): Promise<Blob> {
  const [A, B] = await Promise.all([open(orig, 1700), open(out, 1700)])
  if (items.some(i => i.cat === 'gafas')) return toBlob(B, 'image/jpeg', .94)
  try {
    const { liteFace } = await import('./lite'), q = ph.pose.pts, cx = q[0].x, cy = q[0].y, ear = Math.max(.03, Math.hypot((q[7].x - q[8].x), (q[7].y - q[8].y) * ph.h / ph.w))
    const find = async (c: HTMLCanvasElement) => { const s = Math.max(48, ear * c.width * 3.6), x = cx * c.width - s / 2, y = cy * c.height - s / 2, k = canvas(320, 320), g = ctx(k); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, s, s, 0, 0, 320, 320); const f = await liteFace(k); if (!f || f.score < .6) return null; const u = s / 320; return f.k.slice(0, 4).map(p => [p[0] * u + x, p[1] * u + y] as P2) }
    const a = await find(A), b = await find(B); if (!a || !b) throw new Error('sin rostro')
    const mid = (p: P2[]): P2 => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], len = (p: P2[]) => Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) + Math.hypot(p[3][0] - mid(p)[0], p[3][1] - mid(p)[1]), ang = (p: P2[]) => Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), turn = (p: P2[]) => (p[2][0] - mid(p)[0]) / Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])
    const n = B.width / A.width, k = len(b) / len(a), rot = ang(b) - ang(a), ma = mid(a), mb = mid(b)
    if (k / n < .72 || k / n > 1.4 || Math.abs(rot) > .3 || Math.abs(turn(a) - turn(b)) > .22) throw new Error('el rostro cambió de posición')
    const e = Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]), S = Math.ceil(e * 4), x0 = Math.round(mb[0] - S / 2), y0 = Math.round(mb[1] - S / 2), W = canvas(S, S), g = ctx(W); g.imageSmoothingQuality = 'high'; g.translate(mb[0] - x0, mb[1] - y0); g.rotate(rot); g.scale(k, k); g.translate(-ma[0], -ma[1]); g.drawImage(A, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0)
    const w = g.getImageData(0, 0, S, S), bg = ctx(B), o = bg.getImageData(x0, y0, S, S), m = new Float32Array(S * S), dn = (b[3][1] - mb[1]) / e, top = items.some(i => i.cat === 'gorra') ? .42 : .72, cyc = (dn * 1.42 - top) / 2, ry = (dn * 1.42 + top) / 2
    const sum = [0, 0, 0, 0, 0, 0]; let T = 0
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = (x - S / 2) / e, Y = (y - S / 2) / e, dx = X * Math.cos(-rot) - Y * Math.sin(-rot), dy = X * Math.sin(-rot) + Y * Math.cos(-rot), r = Math.hypot(dx / 1.02, (dy - cyc) / ry), v = 1 - sm(.7, 1, r), i = y * S + x; m[i] = w.data[i * 4 + 3] ? v : 0; if (v > .6) { T++; for (let c = 0; c < 3; c++) { sum[c] += w.data[i * 4 + c]; sum[c + 3] += o.data[i * 4 + c] } } }
    const gain = [0, 1, 2].map(c => Math.max(.75, Math.min(1.33, sum[c + 3] / Math.max(1, sum[c])))); if (!T) throw new Error('óvalo vacío')
    for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) o.data[i * 4 + c] = o.data[i * 4 + c] * (1 - m[i]) + Math.min(255, w.data[i * 4 + c] * gain[c]) * m[i]
    bg.putImageData(o, x0, y0)
  } catch (e) { console.warn('Rostro sin fijar:', (e as Error).message) }
  return toBlob(B, 'image/jpeg', .94)
}

/* ---------- memoria: cada conjunto generado se guarda en el dispositivo ---------- */
const LIST = 'vistas', MAX = 40
const key = (ph: Photo, items: Item[], v: View) => 'v:' + [ph.id + '@' + ph.updatedAt, ...items.map(i => i.id + '@' + (i.demo ? 0 : i.updatedAt)).sort(), v].join('|')
export const recall = (ph: Photo, items: Item[], v: View) => getBlob(key(ph, items, v))
async function remember(ph: Photo, items: Item[], v: View, b: Blob, db: ReturnType<typeof handle>) {
  // si a mitad de camino cambió la cuenta o se borró a la persona, la foto no se guarda
  if (db !== handle() || !ph.demo && !getState().photos.some(p => p.id === ph.id)) return
  const k = key(ph, items, v), l = [k, ...((await get<string[]>(LIST, db)) ?? []).filter(x => x !== k)]; await putBlob(k, b, db); await set(LIST, l.slice(0, MAX), db); for (const x of l.slice(MAX)) await delBlob(x)
}
/** Al borrar una persona o una prenda se borran también las fotos generadas con ella. */
export async function forget(id?: string) { const db = handle(), l = (await get<string[]>(LIST, db)) ?? [], out = id ? l.filter(k => k.includes(id + '@')) : l; for (const k of out) await delBlob(k); const rest = l.filter(k => !out.includes(k)); rest.length ? await set(LIST, rest, db) : await del(LIST, db) }

/* ---------- acciones ---------- */
export async function vestir(person: Blob, ph: Photo, worn: Item[], say: Say, again = false): Promise<Blob> {
  const items = pickItems(worn), db = handle(); say('Preparando tus prendas')
  const refs = [await toBlob(await open(person, 1088), 'image/jpeg', .93), ...await Promise.all(items.map(i => flat(i)))], raw = await edit(dressPrompt(items, ph.avatar === 'silueta'), refs, ph.w / ph.h, say, again ? Math.floor(Math.random() * 1e6) : 7)
  say('Cuidando tu rostro'); const b = await lockFace(person, raw, ph, items)
  if (again) for (const v of VIEWS) await delBlob(key(ph, worn, v.id))
  await remember(ph, worn, 'frente', b, db); return b
}
/** Foto hecha en la app de Gemini: se cuida el rostro y se guarda igual que las demás. */
export async function traer(img: Blob, person: Blob, ph: Photo, worn: Item[]): Promise<Blob> { const db = handle(), b = await lockFace(person, img, ph, worn); await remember(ph, worn, 'frente', b, db); return b }
export async function girar(front: Blob, ph: Photo, worn: Item[], v: Exclude<View, 'frente'>, say: Say): Promise<Blob> { const db = handle(), b = await edit(turnPrompt(v), [front], ph.w / ph.h, say); await remember(ph, worn, v, b, db); return b }
/** Cuerpo natural a partir de la selfie: corrige la proporción de la cabeza y une cuello, pelo y tono. */
export const cuerpo = (montage: Blob, face: Blob, ph: Photo, say: Say) => edit(bodyPrompt(ph.face?.contextura ?? 1), [montage, face], ph.w / ph.h, say, Math.floor(Math.random() * 1e6))
