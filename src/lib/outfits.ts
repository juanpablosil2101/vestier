import { chroma, flatter, hexLab, hue, hueGap, isNeutral } from './color'
import type { Item, Profile } from './types'
/** Recomendador sin IA externa: arma todas las combinaciones válidas del armario y las puntúa. */
export const OCCASIONS = [
  { id: 'diario', label: 'Día normal', f: 2 }, { id: 'oficina', label: 'Oficina', f: 3.2 }, { id: 'cita', label: 'Cita', f: 3.1 }, { id: 'salir', label: 'Salir de noche', f: 3.3 },
  { id: 'viaje', label: 'Viaje', f: 1.9 }, { id: 'deporte', label: 'Plan activo', f: 1.2 }, { id: 'formal', label: 'Evento formal', f: 4.4 },
] as const
export type Occ = typeof OCCASIONS[number]['id']
export interface Ctx { occ: Occ; temp: number; rain?: boolean; anchor?: string; profile: Profile; avoidIds?: Set<string>; accessories?: boolean }
export interface Outfit { ids: string[]; score: number; why: string[]; parts: { color: number; piel: number; ocasion: number; clima: number } }
const main = (i: Item) => i.colors[0]?.hex ?? '#888888'
function pairColor(a: Item, b: Item): [number, string] {
  const x = main(a), y = main(b), nx = isNeutral(x), ny = isNeutral(y), lx = hexLab(x), ly = hexLab(y), gap = Math.abs(lx[0] - ly[0]), na = a.colors[0]?.name, nb = b.colors[0]?.name
  if (nx && ny) return gap > 28 ? [.86, `${na} con ${nb}: neutros con buen contraste`] : gap > 12 ? [.76, `${na} con ${nb}: neutros cercanos, look tranquilo`] : [na === nb ? .66 : .56, `${na} de arriba abajo: monocromático`]
  if (nx || ny) return [.84 + Math.min(.08, gap / 600), `${nx ? nb : na} protagonista sobre base ${nx ? na : nb}`]
  const h = hueGap(hue(lx), hue(ly))
  if (h < 32) return [.78, `${na} y ${nb}: tonos vecinos`]
  if (h > 145) return [.74, `${na} y ${nb}: complementarios`]
  if (chroma(lx) < 32 || chroma(ly) < 32) return [.6, `${na} y ${nb}: contraste suave`]
  return [.34, `${na} y ${nb}: colores que compiten`]
}
const need = (t: number) => t >= 27 ? 0 : t >= 22 ? 1.2 : t >= 17 ? 2.6 : t >= 11 ? 4 : t >= 5 ? 5.2 : 6.4
export function score(set: Item[], c: Ctx): Outfit {
  const O = OCCASIONS.find(o => o.id === c.occ)!, body = set.filter(i => ['top', 'capa', 'pantalon', 'falda', 'vestido', 'calzado'].includes(i.cat)), why: string[] = []
  const face = set.find(i => i.cat === 'capa') ?? set.find(i => i.cat === 'top' || i.cat === 'vestido')!, up = set.find(i => i.cat === 'top' || i.cat === 'vestido')!, low = set.find(i => i.cat === 'pantalon' || i.cat === 'falda'), shoe = set.find(i => i.cat === 'calzado')
  let sum = 0, w = 0, best: [number, string] = [0, '']
  for (let i = 0; i < body.length; i++) for (let j = i + 1; j < body.length; j++) { const k = body[i].cat === 'calzado' || body[j].cat === 'calzado' ? .5 : 1, p = pairColor(body[i], body[j]); sum += p[0] * k; w += k; if (k === 1 && p[0] > best[0]) best = p }
  let color = w ? sum / w : .7; const strong = new Set(body.filter(i => !isNeutral(main(i))).map(i => i.colors[0]?.name)); if (strong.size > 2) color -= .15 * (strong.size - 2)
  const pat = set.filter(i => i.pattern).length; if (pat > 1) color -= .22 * (pat - 1)
  if (best[1]) why.push(cap(best[1]))
  const piel = Math.max(flatter(main(up), c.profile.tone), flatter(main(face), c.profile.tone) * .96)
  if (c.profile.tone && piel > .68) why.push(`El ${face.colors[0]?.name} favorece tu subtono ${c.profile.tone.under === 'calido' ? 'cálido' : c.profile.tone.under === 'frio' ? 'frío' : 'neutro'}`)
  const f = body.map(i => i.formal), avg = f.reduce((a, b) => a + b, 0) / f.length, range = Math.max(...f) - Math.min(...f)
  const ocasion = Math.max(0, 1 - Math.abs(avg - O.f) * .42 - Math.max(0, range - 1.4) * .16)
  if (ocasion > .8) why.push(`Nivel correcto para ${O.label.toLowerCase()}`)
  const heat = body.reduce((a, i) => a + i.warmth * (i.cat === 'calzado' ? .4 : i.cat === 'capa' ? 1.2 : 1), 0), clima = Math.max(0, 1 - Math.abs(heat - need(c.temp)) * .22)
  if (clima > .78) why.push(`Abriga lo justo para ${c.temp} °C`)
  let extra = 0
  if (up.worn && Date.now() - up.worn < 6 * 864e5) extra -= .06
  if (c.rain && shoe && /blanc|lona|gamuza|ante/i.test(shoe.name)) { extra -= .12; why.push('Con lluvia, cuida ese calzado') }
  if (c.profile.avoid.some(a => set.some(i => i.colors.some(q => q.name.includes(a))))) extra -= .3
  const s = color * .36 + piel * (c.profile.tone ? .2 : .08) + ocasion * .28 + clima * .24 + extra + (low?.pattern && up.pattern ? -.1 : 0)
  return { ids: set.map(i => i.id), score: Math.max(0, Math.min(1, s / (c.profile.tone ? 1.0 : .88))), why: why.slice(0, 3), parts: { color, piel, ocasion, clima } }
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
/** Lectura del conjunto puesto: su mejor ocasión y el rango de clima en que funciona. */
export function rate(set: Item[], profile: Profile) {
  const has = (...c: string[]) => set.some(i => c.includes(i.cat)); if (!has('vestido') && !(has('top') && has('pantalon', 'falda'))) return null
  const at = (occ: Occ, temp: number) => score(set, { occ, temp, profile }), temps = Array.from({ length: 35 }, (_, t) => [t, at('diario', t).parts.clima] as const), top = Math.max(...temps.map(t => t[1])), fit = temps.filter(t => t[1] >= top - .001).map(t => t[0]), mid = fit[fit.length >> 1]
  const best = OCCASIONS.map(o => ({ o, r: at(o.id, mid) })).sort((a, b) => b.r.score - a.r.score)[0]
  return { score: Math.round(best.r.score * 100), occasion: best.o.label, from: fit[0], to: fit[fit.length - 1], color: Math.round(Math.max(0, Math.min(1, best.r.parts.color)) * 100), why: best.r.why[0] as string | undefined }
}
/** Cuántos conjuntos distintos se pueden armar, sin contar accesorios. */
export function possible(items: Item[]) { const n = (...c: string[]) => items.filter(i => i.owned && c.includes(i.cat)).length; return (n('top') * n('pantalon', 'falda') + n('vestido')) * (1 + n('capa')) * Math.max(1, n('calzado')) }
export function missing(items: Item[]): string[] {
  const h = (...c: string[]) => items.some(i => c.includes(i.cat)), o: string[] = []
  if (!h('vestido')) { if (!h('top')) o.push('una parte de arriba'); if (!h('pantalon', 'falda')) o.push('un pantalón o una falda') } else if (!h('top') !== !h('pantalon', 'falda')) o.push(h('top') ? 'un pantalón o una falda para tus partes de arriba' : 'una parte de arriba')
  if (!h('calzado')) o.push('calzado'); return o
}
export function combos(items: Item[], c: Ctx): Outfit[] {
  const by = (k: string) => items.filter(i => i.cat === k), tops = by('top'), low = [...by('pantalon'), ...by('falda')], dr = by('vestido'), sh: (Item | null)[] = by('calzado').length ? by('calzado') : [null]
  const layers: (Item | null)[] = c.temp < 24 || items.find(i => i.id === c.anchor)?.cat === 'capa' ? [null, ...by('capa')] : [null]
  const bases = [...tops.flatMap(t => low.map(l => [t, l])), ...dr.map(d => [d])], out: Outfit[] = []
  // tope de cómputo para armarios grandes: muestreo uniforme
  const total = bases.length * layers.length * sh.length, step = Math.max(1, Math.ceil(total / 24000)); let n = 0
  for (const b of bases) for (const l of layers) for (const s of sh) { if (n++ % step) continue; const set = [...b, ...(l ? [l] : []), ...(s ? [s] : [])]; if (c.anchor && !set.some(i => i.id === c.anchor) && !isExtra(items, c.anchor)) continue; out.push(score(set, c)) }
  return out.sort((a, b) => b.score - a.score)
}
const isExtra = (items: Item[], id: string) => ['gorra', 'gafas', 'bolso', 'cinturon', 'reloj', 'collar', 'bufanda'].includes(items.find(i => i.id === id)?.cat ?? '')
/** Los mejores, distintos entre sí: máximo una prenda principal repetida por par. */
export function suggest(items: Item[], c: Ctx, n = 6): Outfit[] {
  const all = combos(items, c), pick: Outfit[] = []
  for (const lim of [1, 2, 3]) { for (const o of all) { if (pick.length >= n) break; if (pick.includes(o)) continue; if (pick.every(p => p.ids.filter(i => o.ids.includes(i) && i !== c.anchor).length <= lim)) pick.push(o) } }
  return pick.sort((a, b) => b.score - a.score).map((o, n) => c.accessories === false ? o : accessorize(o, items, c, n))
}
/** Como mucho dos accesorios, rotando para que las propuestas no se repitan. */
function accessorize(o: Outfit, items: Item[], c: Ctx, n = 0): Outfit {
  const O = OCCASIONS.find(x => x.id === c.occ)!, set = o.ids.map(i => items.find(x => x.id === i)!), ids = [...o.ids]
  const K = ['bolso', 'gafas', 'gorra', 'bufanda', 'cinturon', 'collar', 'reloj'], a = items.find(i => i.id === c.anchor)?.cat, turn = [...K.slice(n % 3), ...K.slice(0, n % 3)].sort((x, y) => +(y === a) - +(x === a))
  for (const k of turn) {
    if (ids.length >= o.ids.length + 2) break
    if (k === 'gafas' && (c.rain || c.temp < 16) || k === 'gorra' && O.f > 2.4 || k === 'bufanda' && c.temp > 15) if (items.find(i => i.id === c.anchor)?.cat !== k) continue
    const q = items.filter(i => i.cat === k).map(i => [set.reduce((a, s) => a + pairColor(i, s)[0], 0) / set.length - Math.abs(i.formal - O.f) * .12 + (i.id === c.anchor ? 9 : 0), i] as const).sort((a, b) => b[0] - a[0])[0]
    if (q && q[0] > .5) ids.push(q[1].id)
  }
  return { ...o, ids }
}
export function week(items: Item[], base: Ctx, days: Occ[]): Outfit[] {
  const used = new Set<string>(), out: Outfit[] = []; let lastShoe = ''
  for (const occ of days) {
    const all = combos(items, { ...base, occ }), top = (o: Outfit) => o.ids.find(i => ['top', 'vestido'].includes(items.find(x => x.id === i)!.cat))!, shoe = (o: Outfit) => o.ids.find(i => items.find(x => x.id === i)!.cat === 'calzado') ?? ''
    const o = all.find(x => !used.has(top(x)) && shoe(x) !== lastShoe) ?? all.find(x => !used.has(top(x))) ?? all.find(x => shoe(x) !== lastShoe) ?? all[0]; if (!o) break
    used.add(top(o)); lastShoe = shoe(o); out.push(accessorize(o, items, { ...base, occ }, out.length))
  }
  return out
}
/** ¿Conviene comprarla? Cuántos outfits buenos abre y qué tan parecida es a algo que ya tienes. */
export function worth(x: Item, items: Item[], p: Profile) {
  const own = items.filter(i => i.owned && i.id !== x.id), good = OCCASIONS.slice(0, 5).reduce((n, o) => n + combos([...own, x], { occ: o.id, temp: x.warmth >= 2 ? 15 : 22, anchor: x.id, profile: p }).filter(c => c.score > .72).length, 0)
  const twin = own.filter(i => i.cat === x.cat).map(i => { const a = hexLab(main(i)), b = hexLab(main(x)); return [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + Math.abs(i.formal - x.formal) * 8, i] as const }).sort((a, b) => a[0] - b[0])[0]
  return { good, twin: twin && twin[0] < 16 ? twin[1] : undefined }
}
export async function weather(): Promise<{ temp: number; rain: boolean }> {
  const p = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, () => no(new Error('No tengo permiso de ubicación. Ajusta la temperatura a mano.')), { timeout: 9000, maximumAge: 36e5 }))
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude.toFixed(2)}&longitude=${p.coords.longitude.toFixed(2)}&daily=apparent_temperature_max,precipitation_probability_max&current=apparent_temperature&forecast_days=1&timezone=auto`)
  if (!r.ok) throw new Error('No se pudo leer el clima.'); const j = await r.json(); return { temp: Math.round((j.current.apparent_temperature + j.daily.apparent_temperature_max[0]) / 2), rain: j.daily.precipitation_probability_max[0] >= 50 }
}
