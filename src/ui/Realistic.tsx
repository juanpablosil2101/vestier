import { useState } from 'react'
import { Copy, Download, ExternalLink, Share2, Upload } from 'lucide-react'
import { b64, canvas, ctx, loadImg, save, toBlob } from '../lib/img'
import { hasKey, realTryOn } from '../lib/gemini'
import { fashnCan } from '../lib/fashn'
import { IMAGE_USD } from '../lib/config'
import { currentPhoto, getState, patch, urlOf } from '../lib/store'
import { wornItems } from '../lib/wear'
import type { Item } from '../lib/types'
import { overlay, type StageApi } from './Stage'
import { FileBtn, Sheet, fail, toast } from './bits'
void b64
/** Las prendas se envían en JPG sobre blanco para no perder el recorte. */
async function flat(i: Item): Promise<Blob> { const im = await loadImg(await urlOf(i)), k = Math.min(1, 900 / Math.max(im.width, im.height)), c = canvas(im.width * k + 60, im.height * k + 60), g = ctx(c); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 30, 30, im.width * k, im.height * k); return toBlob(c, 'image/jpeg', .92) }
/** Lámina única (persona + prendas) para usar en la app de Gemini. */
async function board(person: Blob, items: Item[]): Promise<Blob> {
  const p = await loadImg(URL.createObjectURL(person)), H = 1500, pw = p.width * H / p.height, cols = items.length > 4 ? 3 : 2, cell = 420, c = canvas(pw + 40 + cols * cell, H), g = ctx(c); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(p, 0, 0, pw, H)
  const rows = Math.ceil(items.length / cols), ch = Math.min(H / rows, 560); g.font = '600 26px sans-serif'; g.fillStyle = '#17242e'; g.textAlign = 'center'
  for (const [n, i] of items.entries()) { const im = await loadImg(await urlOf(i)), x = pw + 40 + (n % cols) * cell, y = Math.floor(n / cols) * ch, k = Math.min((cell - 50) / im.width, (ch - 90) / im.height); g.drawImage(im, x + (cell - im.width * k) / 2, y + 20, im.width * k, im.height * k); g.fillText(i.name.slice(0, 30), x + cell / 2, y + ch - 26) }
  return toBlob(c, 'image/jpeg', .93)
}
const boardPrompt = (items: Item[]) => `En la imagen, a la izquierda está la persona y a la derecha sus prendas reales: ${items.map(i => i.name).join(', ')}. Genera UNA fotografía vertical 3:4 de esa misma persona de cuerpo entero con TODAS esas prendas puestas, reemplazando la ropa que lleva, con caída, talla y sombras naturales. Conserva exactamente color, estampado y detalles de cada prenda. Mantén intactos rostro, tono de piel, pelo, proporciones, pose, fondo e iluminación. No incluyas las prendas sueltas ni texto.`
export function Realistic({ stage, onClose, onResult }: { stage: StageApi; onClose: () => void; onResult: (b: Blob) => void }) {
  const items = wornItems(getState()), [st, setSt] = useState(''), [ok, setOk] = useState(false), [mine, setMine] = useState<{ b: Blob; copied?: string } | null>(null), demo = items.filter(fashnCan)
  const run = async (f: () => Promise<Blob>) => { try { const b = await f(); setSt(''); onResult(b) } catch (e) { setSt(''); fail(e) } }
  const packs = () => Promise.all(items.map(async i => ({ item: i, blob: await flat(i) })))
  const prompt = boardPrompt(items)
  const share = async () => { if (!mine) return; const f = new File([mine.b], 'vestier.jpg', { type: 'image/jpeg' }); try { await navigator.clipboard?.writeText(prompt).catch(() => { }); await navigator.share({ files: [f], text: prompt }) } catch (e) { if ((e as Error).name !== 'AbortError') fail(e) } }
  const canShare = !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] })
  if (!items.length) return <Sheet title="Verlo como foto real" onClose={onClose}><p>Ponte al menos una prenda y vuelve a abrir esta opción.</p></Sheet>
  return <Sheet title="Verlo como foto real" onClose={onClose}>
    {st ? <div className="wait" role="status"><div className="tape-load" /><p>{st}</p><p className="hint">Puede tardar un minuto. No cierres esta pantalla.</p></div> : <>
      <p>El espejo es inmediato y aproximado. Aquí una IA genera la foto con pliegues y sombras reales. Es una simulación: la talla y la caída pueden variar.</p>
      <label className="ck consent"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />Entiendo que mi foto y las prendas se envían al servicio que elija, y tengo permiso de quien aparece.</label>
      <section className="opt"><h3>Con mi app de Gemini</h3><p>Usa tu plan de Gemini, sin costo extra. Preparo una lámina y las instrucciones; tú traes el resultado.</p>
        {!mine ? <button className="btn main" disabled={!ok} onClick={async () => { try { setMine({ b: await board(await stage.person(), items) }) } catch (e) { fail(e) } }}>Preparar lámina</button> : <ol className="steps">
          {canShare && <li><button className="btn" onClick={share}><Share2 size={17} />Compartir con Gemini</button></li>}
          <li><button className="btn" onClick={async () => { try { const png = await loadImg(URL.createObjectURL(mine.b)).then(i => { const c = canvas(i.width, i.height); ctx(c).drawImage(i, 0, 0); return toBlob(c, 'image/png') }); await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); setMine({ ...mine, copied: 'img' }); toast('Lámina copiada. Pégala en Gemini.') } catch { save(mine.b, 'vestier-lamina.jpg'); toast('Descargué la lámina para que la adjuntes.') } }}><Copy size={17} />1. Copiar la lámina</button></li>
          <li><a className="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener"><ExternalLink size={17} />2. Abrir Gemini y pegarla</a></li>
          <li><button className="btn" onClick={() => navigator.clipboard.writeText(prompt).then(() => toast('Instrucciones copiadas'), fail)}><Copy size={17} />3. Copiar las instrucciones</button></li>
          <li><FileBtn onFiles={([f]) => onResult(f)}><Upload size={17} />4. Traer la imagen generada</FileBtn></li>
        </ol>}
      </section>
      <section className="opt"><h3>Automático con Gemini</h3><p>Un toque. Cerca de US${(IMAGE_USD + .006).toFixed(2).replace('.', ',')} por foto, que puedes cubrir con los US$10 mensuales de Google AI Pro.</p>
        {hasKey() ? <button className="btn" disabled={!ok} onClick={() => { setSt('Gemini está vistiendo tu foto'); run(async () => realTryOn(await stage.person(), await packs())) }}>Generar con mi clave</button> : <button className="btn" onClick={() => { onClose(); patch({ view: 'ajustes' }) }}>Configurar mi clave</button>}
      </section>
      <section className="opt"><h3>Gratis con FASHN</h3><p>Modelo abierto en Hugging Face, con cupo pequeño: sin cuenta alcanza para unas dos prendas al día. Tarda cerca de 20 segundos por prenda. El calzado y los accesorios se agregan con el espejo.</p>
        <button className="btn" disabled={!ok || !demo.length} onClick={() => { setSt('Conectando con el servicio gratuito'); run(async () => { const b = await (await import('../lib/fashn')).fashn(await stage.person(), await packs(), setSt); setSt('Agregando calzado y accesorios'); return overlay(b, currentPhoto(getState()), items.filter(i => !fashnCan(i))) }) }}>{demo.length ? `Generar ${demo.length === 1 ? 'la prenda' : demo.length + ' prendas'}` : 'No hay ropa compatible puesta'}</button>
      </section></>}
  </Sheet>
}
export const saveImg = (b: Blob) => save(b, 'vestier-look.jpg')
export { Download }
