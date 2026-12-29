import { describe, expect, it } from 'vitest'
import { colorName, dominant, flatter, hexLab, itaGroup, toneFromLab, MONK } from './color'
import { analyze, body, dress } from './fit'
import { combos, missing, suggest, week, worth } from './outfits'
import { mergeProfile } from './store'
import { DEMO_ITEMS, DEMO_PHOTOS } from './demo'
import type { Item } from './types'
const prof = { avoid: [], updatedAt: 0 }
describe('color', () => {
  it('nombra colores comunes', () => { expect(colorName('#ffffff')).toBe('blanco'); expect(colorName('#1a1a1b')).toBe('negro'); expect(colorName('#1b2a4a')).toBe('azul marino') })
  it('ordena la escala Monk por ITA de claro a oscuro', () => { const i = MONK.map(h => toneFromLab(hexLab(h)).ita); expect(i[0]).toBeGreaterThan(i[5]); expect(i[5]).toBeGreaterThan(i[8]) })
  it('cada tono Monk se reconoce a sí mismo', () => MONK.forEach((h, i) => expect(toneFromLab(hexLab(h)).monk).toBe(i + 1)))
  it('cortes ITA', () => { expect(itaGroup(60)).toBe('muy claro'); expect(itaGroup(20)).toBe('trigueño'); expect(itaGroup(-40)).toBe('oscuro') })
  it('el subtono cambia la recomendación', () => { const t = toneFromLab(hexLab('#a07e56')); expect(flatter('#d99a1c', { ...t, under: 'calido' })).toBeGreaterThan(flatter('#d99a1c', { ...t, under: 'frio' })) })
  it('encuentra el color dominante', () => { const d = new Uint8ClampedArray(4000 * 4); for (let i = 0; i < 4000; i++) d.set(i % 10 ? [27, 42, 74, 255] : [255, 255, 255, 255], i * 4); expect(dominant(d)[0].name).toBe('azul marino') })
})
describe('perfil', () => {
  it('fusiona por campo y respeta lo borrado', () => { const a = { avoid: [], heightCm: 170, at: { heightCm: 5, metal: 1 }, metal: 'dorado' as const, updatedAt: 5 }, b = { avoid: [], at: { heightCm: 1, metal: 9 }, heightCm: 160, updatedAt: 9 }; const m = mergeProfile(a, b); expect(m.heightCm).toBe(170); expect(m.metal).toBeUndefined(); expect(mergeProfile(b, a)).toEqual(m) })
})
describe('ajuste', () => {
  const W = 200, H = 220, a = new Uint8ClampedArray(W * H * 4), f = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[(y * W + x) * 4 + 3] = 255 }
  f(50, 5, 150, 215); f(5, 20, 50, 70); f(150, 20, 195, 70); f(5, 70, 40, 200); f(160, 70, 195, 200)
  it('detecta las dos mangas y lleva los puños a las muñecas', () => {
    const k = analyze(a, W, H, 'top'); expect(k.sleeve![0]).toBeTruthy(); expect(k.sleeve![1]).toBeTruthy()
    const b = body(DEMO_PHOTOS[0].pose, 616, 832), p = dress(k, b, 'top'); expect(p).toHaveLength(3)
    const last = p[0].pos.slice(-30), cx = last.filter((_, i) => i % 2 === 0).reduce((s, v) => s + v, 0) / 15; expect(Math.abs(cx - b.wr[0][0])).toBeLessThan(45)
    p.forEach(q => q.pos.forEach(v => expect(Number.isFinite(v)).toBe(true)))
  })
})
describe('combinaciones', () => {
  const c = { occ: 'oficina', temp: 20, profile: prof } as const
  it('solo usa prendas del armario y nunca mezcla vestido con pantalón', () => { for (const o of combos(DEMO_ITEMS, c)) { const k = o.ids.map(i => DEMO_ITEMS.find(x => x.id === i)!.cat); expect(k.includes('vestido') && (k.includes('pantalon') || k.includes('falda') || k.includes('top'))).toBe(false) } })
  it('respeta la prenda ancla', () => suggest(DEMO_ITEMS, { ...c, anchor: 'demo-falda-plisada-vino' }).forEach(o => expect(o.ids).toContain('demo-falda-plisada-vino')))
  it('un ancla que es accesorio aparece', () => suggest(DEMO_ITEMS, { ...c, anchor: 'demo-gorra-azul' }).forEach(o => expect(o.ids).toContain('demo-gorra-azul')))
  it('con frío propone capa', () => expect(suggest(DEMO_ITEMS, { ...c, temp: 9 })[0].ids.some(i => DEMO_ITEMS.find(x => x.id === i)!.cat === 'capa')).toBe(true))
  it('la semana no repite parte de arriba mientras haya', () => { const w = week(DEMO_ITEMS, c, ['oficina', 'oficina', 'diario', 'salir', 'diario']); const t = w.map(o => o.ids.find(i => ['top', 'vestido'].includes(DEMO_ITEMS.find(x => x.id === i)!.cat))); expect(new Set(t).size).toBe(5) })
  it('avisa lo que falta', () => { expect(missing([])).toHaveLength(3); expect(missing(DEMO_ITEMS)).toHaveLength(0) })
  it('detecta duplicados al comprar', () => { const x: Item = { ...DEMO_ITEMS[3], id: 'x', owned: false }; expect(worth(x, DEMO_ITEMS, prof).twin?.id).toBe('demo-hoodie-negro') })
})

import { possible, rate } from './outfits'
import { DEMO_ITEMS } from './demo'
describe('lectura del look', () => {
  const g = (...n: string[]) => n.map(x => DEMO_ITEMS.find(i => i.id === 'demo-' + x)!)
  it('puntúa un conjunto completo y calla si falta algo', () => { const r = rate(g('camiseta-blanca', 'jean-indigo', 'tenis-blancos'), { avoid: [], updatedAt: 0 })!; expect(r.score).toBeGreaterThan(60); expect(r.from).toBeLessThanOrEqual(r.to); expect(rate(g('camiseta-blanca'), { avoid: [], updatedAt: 0 })).toBeNull(); expect(rate([], { avoid: [], updatedAt: 0 })).toBeNull() })
  it('cuenta combinaciones', () => { expect(possible(g('camiseta-blanca', 'jean-indigo', 'tenis-blancos', 'botines-negros', 'chaqueta-jean'))).toBe(4); expect(possible([])).toBe(0) })
})
