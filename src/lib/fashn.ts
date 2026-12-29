import { FASHN_SPACE } from './config'
import { secret } from './store'
import type { Item } from './types'
/** Render gratuito con FASHN VTON 1.5 (Apache-2.0) en Hugging Face. Solo ropa, una prenda por pasada. */
const KIND: Partial<Record<Item['cat'], string>> = { top: 'tops', capa: 'tops', pantalon: 'bottoms', falda: 'bottoms', vestido: 'one-pieces' }
export const fashnCan = (i: Item) => !!KIND[i.cat]
export async function fashn(person: Blob, garments: { item: Item; blob: Blob }[], onP: (m: string) => void): Promise<Blob> {
  const { Client, handle_file } = await import('@gradio/client'); onP('Conectando con el servicio gratuito')
  const app = await Client.connect(FASHN_SPACE, (secret.get('hf') ? { token: secret.get('hf') } : {}) as object); let cur = person
  const order = ['vestido', 'pantalon', 'falda', 'top', 'capa'], list = garments.filter(g => fashnCan(g.item)).sort((a, b) => order.indexOf(a.item.cat) - order.indexOf(b.item.cat))
  for (const [n, g] of list.entries()) {
    onP(`Vistiendo ${g.item.name.toLowerCase()} (${n + 1} de ${list.length})`)
    const r = await app.predict('/try_on', [handle_file(cur), handle_file(g.blob), KIND[g.item.cat], 'flat-lay', 30, 1.5, 42, true]).catch((e: any) => { throw new Error(/quota|gpu/i.test(e?.message ?? '') ? 'Se agotó el cupo gratuito de hoy en Hugging Face. Usa «Con mi app de Gemini», vuelve mañana o agrega una clave gratuita en Ajustes.' : 'El servicio gratuito no respondió. Suele pasar cuando está en reposo; inténtalo en unos minutos.') })
    const o = (r.data as any[])[0], u = o?.url ?? o?.image?.url ?? o?.[0]?.image?.url; if (!u) throw new Error('El servicio gratuito no devolvió imagen.')
    cur = await (await fetch(u)).blob()
  }
  return cur
}
