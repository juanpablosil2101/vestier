import { useEffect, useState } from 'react'
import { Copy, Download, ClipboardPaste, ExternalLink, Share2, Upload } from 'lucide-react'
import { b64, canvas, ctx, loadImg, save, toBlob } from '../lib/img'
import { hasKey, picture } from '../lib/gemini'
import { agree, agreed, connect, dressPrompt, engine, flat, left, pickItems } from '../lib/vestir'
import { IMAGE_USD } from '../lib/config'
import { currentPhoto, getState, patch, urlOf } from '../lib/store'
import { wornItems } from '../lib/wear'
import type { Item } from '../lib/types'
import { type StageApi } from './Stage'
import { FileBtn, Sheet, fail, toast } from './bits'
void b64
/** Lámina única (persona + prendas) para usar en la app de Gemini. */
async function board(person: Blob, items: Item[]): Promise<Blob> {
  const p = await loadImg(URL.createObjectURL(person)), H = 1500, pw = p.width * H / p.height, cols = items.length > 4 ? 3 : 2, cell = 420, c = canvas(pw + 40 + cols * cell, H), g = ctx(c); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(p, 0, 0, pw, H)
  const rows = Math.ceil(items.length / cols), ch = Math.min(H / rows, 560); g.font = '600 26px sans-serif'; g.fillStyle = '#17242e'; g.textAlign = 'center'
  for (const [n, i] of items.entries()) { const im = await loadImg(await urlOf(i)), x = pw + 40 + (n % cols) * cell, y = Math.floor(n / cols) * ch, k = Math.min((cell - 50) / im.width, (ch - 90) / im.height); g.drawImage(im, x + (cell - im.width * k) / 2, y + 20, im.width * k, im.height * k); g.fillText(i.name.slice(0, 30), x + cell / 2, y + ch - 26) }
  return toBlob(c, 'image/jpeg', .93)
}
const boardPrompt = (items: Item[]) => `En la imagen, a la izquierda está una persona adulta y a la derecha sus prendas reales: ${items.map(i => i.name).join(', ')}. Genera UNA fotografía vertical 3:4 de esa misma persona, de cuerpo entero, vestida con TODAS esas prendas a la vez. Quita por completo la ropa que lleva: no debe asomar nada de ella en cuello, mangas, cintura ni tobillos. Las prendas son de su talla y le quedan ceñidas y bien puestas: costuras sobre los hombros, tela que sigue el pecho, la cintura, la cadera, los brazos y las piernas, mangas hasta la muñeca, pliegues, tensión y sombras naturales. Nada puede verse plano, pegado, flotando ni sobredimensionado. Copia exactamente color, estampado, textura, botones, cuello, bolsillos y largo de cada prenda. Mantén idénticos rostro, expresión, pelo, tono de piel, proporciones del cuerpo, pose, manos, fondo, encuadre y luz. Debe parecer una foto real frente al espejo. No incluyas las prendas sueltas ni texto.`
export function Realistic({ stage, onClose, onResult, onGo }: { stage: StageApi; onClose: () => void; onResult: (b: Blob) => void; onGo: () => void }) {
  const items = wornItems(getState()), [st, setSt] = useState(''), [ok, setOk] = useState(agreed), [eng, setEng] = useState(engine), [quota, setQuota] = useState(''), [mine, setMine] = useState<{ b: Blob; copied?: string } | null>(null)
  useEffect(() => { left().then(setQuota) }, [eng])
  const paste = async () => { try { for (const c of await navigator.clipboard.read()) { const t = c.types.find(x => x.startsWith('image/')); if (t) return onResult(await c.getType(t)) } toast('No hay una imagen copiada. En Gemini, abre la foto y elige «Copiar imagen».', true) } catch { toast('El navegador no dejó leer el portapapeles. Usa «Traer la imagen».', true) } }
  const run = async (f: () => Promise<Blob>) => { try { const b = await f(); setSt(''); onResult(b) } catch (e) { setSt(''); fail(e) } }
  const prompt = boardPrompt(items)
  const share = async () => { if (!mine) return; const f = new File([mine.b], 'vestier.jpg', { type: 'image/jpeg' }); try { await navigator.clipboard?.writeText(prompt).catch(() => { }); await navigator.share({ files: [f], text: prompt }) } catch (e) { if ((e as Error).name !== 'AbortError') fail(e) } }
  const canShare = !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] })
  if (!items.length) return <Sheet title="Verme vestido de verdad" onClose={onClose}><p>Ponte al menos una prenda y vuelve a abrir esta opción.</p></Sheet>
  return <Sheet title="Verme vestido de verdad" onClose={onClose}>
    {st ? <div className="wait" role="status"><div className="tape-load" /><p>{st}</p><p className="hint">Puede tardar un minuto. No cierres esta pantalla.</p></div> : <>
      <p>Una IA vuelve a fotografiarte con toda la ropa puesta: ajustada a tu cuerpo, con pliegues y sombras reales. Es una simulación, así que la talla y la caída pueden variar.</p>
      <label className="ck consent"><input type="checkbox" checked={ok} onChange={e => { setOk(e.target.checked); agree(e.target.checked) }} />Soy mayor de edad o tengo permiso de quien aparece, que también lo es. Entiendo que la foto y las prendas se envían al servicio que elija.</label>
      <section className="opt first"><h3>Espejo real, con un toque</h3><p>FLUX, de Black Forest Labs, viste todo el conjunto en una pasada, con calzado y accesorios. Es gratis con una cuenta de Hugging Face y alcanza para unas pocas fotos al día. {quota}</p>
        {eng === 'flux' ? <button className="btn main" disabled={!ok} onClick={() => { onClose(); onGo() }}>Vestirme</button> : <ol className="steps">
          <li><a className="btn sm" href="https://huggingface.co/settings/tokens/new?tokenType=read" target="_blank" rel="noopener"><ExternalLink size={16} />1. Entrar o crear la cuenta y generar un token «Read»</a></li>
          <li><form className="ask" onSubmit={async e => { e.preventDefault(); const i = e.currentTarget.elements[0] as HTMLInputElement; try { const n = await connect(i.value.trim()); setEng(engine()); toast(n ? 'Conectado como ' + n : 'Token guardado') } catch (x) { toast((x as Error).message, true) } }}><input type="password" autoComplete="off" placeholder="2. Pega aquí el token: hf_..." aria-label="Token para el espejo real" /><button className="btn sm">Conectar</button></form></li></ol>}
        {eng !== 'flux' && <p className="hint">Se hace una sola vez. El token queda en este dispositivo.</p>}
      </section>
      <section className="opt"><h3>Con mi app de Gemini</h3><p>Usa tu plan de Gemini, sin costo extra. Preparo una lámina y las instrucciones; tú traes el resultado.</p>
        {!mine ? <button className="btn" disabled={!ok} onClick={async () => { try { setMine({ b: await board(await stage.person(), items) }) } catch (e) { fail(e) } }}>Preparar lámina</button> : <ol className="steps">
          {canShare && <li><button className="btn" onClick={share}><Share2 size={17} />Compartir con Gemini</button></li>}
          <li><button className="btn" onClick={async () => { try { const png = await loadImg(URL.createObjectURL(mine.b)).then(i => { const c = canvas(i.width, i.height); ctx(c).drawImage(i, 0, 0); return toBlob(c, 'image/png') }); await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); setMine({ ...mine, copied: 'img' }); toast('Lámina copiada. Pégala en Gemini.') } catch { save(mine.b, 'vestier-lamina.jpg'); toast('Descargué la lámina para que la adjuntes.') } }}><Copy size={17} />1. Copiar la lámina</button></li>
          <li><a className="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener"><ExternalLink size={17} />2. Abrir Gemini y pegarla</a></li>
          <li><button className="btn" onClick={() => navigator.clipboard.writeText(prompt).then(() => toast('Instrucciones copiadas'), fail)}><Copy size={17} />3. Copiar las instrucciones</button></li>
          <li><FileBtn onFiles={([f]) => onResult(f)}><Upload size={17} />4. Traer la imagen generada</FileBtn> <button className="btn" onClick={paste}><ClipboardPaste size={17} />o pegarla</button></li>
        </ol>}
      </section>
      <section className="opt"><h3>Automático con Gemini</h3><p>Un toque. Cerca de US${(IMAGE_USD + .006).toFixed(2).replace('.', ',')} por foto, que puedes cubrir con los US$10 mensuales de Google AI Pro.</p>
        {hasKey() ? <button className="btn" disabled={!ok} onClick={() => { setSt('Gemini está vistiendo tu foto'); run(async () => { const it = pickItems(items); return picture(dressPrompt(it, currentPhoto(getState()).avatar === 'silueta'), [await stage.person(), ...await Promise.all(it.map(i => flat(i)))]) }) }}>Generar con mi clave</button> : <button className="btn" onClick={() => { onClose(); patch({ view: 'ajustes' }) }}>Configurar mi clave</button>}
      </section></>}
  </Sheet>
}
export const saveImg = (b: Blob) => save(b, 'vestier-look.jpg')
export { Download }
