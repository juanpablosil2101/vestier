import { AutoModel, AutoProcessor, RawImage, pipeline } from '@huggingface/transformers'
import { MODELS } from './config'
/** Recorte con IA en segundo plano: BiRefNet si hay GPU; ORMBG (más liviano) si solo hay procesador. */
let model: Promise<any> | null = null
const gpu = async () => { try { return !!await (navigator as any).gpu?.requestAdapter() } catch { return false } }
const load = () => model ??= (async () => {
  const files = new Map<string, [number, number]>(), progress_callback = (e: any) => { if (e.status === 'progress' && e.total) { files.set(e.file, [e.loaded, e.total]); let a = 0, b = 0; files.forEach(([x, y]) => { a += x; b += y }); postMessage({ p: a / b, m: `Descargando el recortador IA (una sola vez): ${Math.round(a / 1e6)} de ${Math.round(b / 1e6)} MB` }) } }
  if (await gpu()) try {
    const m = await AutoModel.from_pretrained(MODELS.birefnet, { device: 'webgpu', dtype: 'fp16', progress_callback } as any), p = await AutoProcessor.from_pretrained(MODELS.birefnet, {})
    return async (im: RawImage) => { const { pixel_values } = await (p as any)(im.rgb()), r = await (m as any)({ input_image: pixel_values }), o: any = r.output_image ?? Object.values(r)[0], k = await RawImage.fromTensor(o[0].sigmoid().mul(255).to('uint8')).resize(im.width, im.height); return (i: number) => k.data[i * k.channels] }
  } catch (e) { console.warn(e); files.clear() }
  const P: any = await pipeline('background-removal', MODELS.ormbg, { device: 'wasm', dtype: 'q8', progress_callback } as any)
  return async (im: RawImage) => { const r = await P(im.rgb()), o = Array.isArray(r) ? r[0] : r; return (i: number) => o.data[i * o.channels + o.channels - 1] }
})().catch(e => { model = null; throw e })
onmessage = async (e: MessageEvent<{ d: Uint8ClampedArray; w: number; h: number }>) => {
  try {
    const cut = await load(); postMessage({ p: 1, m: 'Recortando con IA' })
    const { d, w, h } = e.data, at = await cut(new RawImage(d, w, h, 4)), a = new Uint8ClampedArray(w * h); for (let i = 0; i < a.length; i++) { const v = Math.max(0, Math.min(1, (at(i) / 255 - .18) / .4)); a[i] = 255 * v * v * (3 - 2 * v) } // refuerza bordes dudosos
    postMessage({ a })
  } catch (x) { postMessage({ e: (x as Error).message || String(x) }) }
}
