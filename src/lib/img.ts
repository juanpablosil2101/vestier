/** Abre la foto respetando la orientación EXIF y la reduce. HEIC funciona donde el navegador lo decodifica (Safari). */
export async function open(file: Blob, max = 1400): Promise<HTMLCanvasElement> {
  let b: ImageBitmap
  try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { throw new Error('No se pudo leer esa imagen. Usa JPG, PNG o WebP (en iPhone: Ajustes, Cámara, Formatos, «Más compatible»).') }
  const k = Math.min(1, max / Math.max(b.width, b.height)), c = canvas(b.width * k, b.height * k); ctx(c).drawImage(b, 0, 0, c.width, c.height); b.close(); return c
}
export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
export const ctx = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!
export const resize = (s: CanvasImageSource & { width: number; height: number }, max: number) => { const k = Math.min(1, max / Math.max(s.width, s.height)), c = canvas(s.width * k, s.height * k); const g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); return c }
export const toBlob = (c: HTMLCanvasElement, type = 'image/webp', q = .9) => new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No se pudo guardar la imagen.')), type, q))
export const loadImg = (u: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo cargar una imagen.')); i.src = u })
export const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(b) })
export const save = (b: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
