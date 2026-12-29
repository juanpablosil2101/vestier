import type { Item, Photo } from './types'
const B = import.meta.env.BASE_URL + 'demo/'
type Row = [string, string, Item['cat'], [string, string][], number, number, boolean?]
const R: Row[] = [
  ['camiseta-blanca', 'Camiseta blanca oversized', 'top', [['#eeeef0', 'blanco']], 2, 0],
  ['sueter-rayas', 'Suéter de rayas', 'top', [['#ece2cf', 'crema'], ['#1b2433', 'azul marino']], 3, 2, true],
  ['camisa-terracota', 'Camisa de lino terracota', 'top', [['#b9614a', 'terracota']], 3, 1],
  ['hoodie-negro', 'Hoodie negro', 'top', [['#1a1a1b', 'negro']], 1, 2],
  ['chaqueta-jean', 'Chaqueta de jean', 'capa', [['#4f7196', 'azul medio']], 2, 2],
  ['sobrecamisa-oliva', 'Sobrecamisa oliva', 'capa', [['#4a4d35', 'verde oliva']], 3, 2],
  ['jean-indigo', 'Jean recto índigo', 'pantalon', [['#26426b', 'azul índigo']], 2, 1],
  ['pantalon-ancho-negro', 'Pantalón ancho negro', 'pantalon', [['#1c1c1d', 'negro']], 4, 1],
  ['chino-beige', 'Chino beige', 'pantalon', [['#c7ae86', 'beige']], 3, 1],
  ['bermuda-gris', 'Bermuda de sastre gris', 'pantalon', [['#77777a', 'gris']], 3, 0],
  ['falda-plisada-vino', 'Falda plisada vino', 'falda', [['#6b1c28', 'vino']], 4, 1],
  ['vestido-lencero-negro', 'Vestido lencero negro', 'vestido', [['#1a1a1b', 'negro']], 4, 0],
  ['tenis-blancos', 'Tenis blancos', 'calzado', [['#e9e9ea', 'blanco']], 2, 1],
  ['botines-negros', 'Botines negros', 'calzado', [['#1b1b1d', 'negro']], 4, 2],
  ['mocasines-cafe', 'Mocasines café', 'calzado', [['#5b2f24', 'café oscuro']], 4, 1],
  ['gorra-azul', 'Gorra azul marino', 'gorra', [['#26375a', 'azul marino']], 1, 0],
  ['gafas-negras', 'Gafas de sol negras', 'gafas', [['#161616', 'negro']], 3, 0],
  ['tote-cafe', 'Bolso tote café', 'bolso', [['#834a30', 'café']], 3, 0],
]
export const DEMO_ITEMS: Item[] = R.map(([f, name, cat, c, formal, warmth, pattern]) => ({ id: 'demo-' + f, name, cat, colors: c.map(([hex, n], i) => ({ hex, name: n, p: i ? .3 : .7 })), formal, warmth, pattern: !!pattern, owned: true, demo: true, url: B + f + '.webp', updatedAt: 0 }))
const mk = (w: number, h: number, o: Record<number, [number, number]>) => ({ pts: Array.from({ length: 33 }, (_, i) => { const p = o[i]; return p ? { x: p[0] / w, y: p[1] / h, v: 1 } : { x: 0, y: 0, v: 0 } }) })
const A = mk(616, 832, { 0: [363, 122], 2: [378, 105], 5: [348, 105], 7: [401, 120], 8: [326, 120], 11: [453, 208], 12: [270, 208], 13: [492, 326], 14: [236, 326], 15: [538, 434], 16: [190, 434], 19: [539, 476], 20: [186, 476], 23: [401, 470], 24: [324, 470], 25: [414, 604], 26: [315, 604], 27: [414, 738], 28: [310, 738], 31: [433, 788], 32: [294, 788] })
const C = mk(616, 832, { 0: [255, 153], 2: [271, 138], 5: [239, 138], 7: [293, 148], 8: [221, 148], 11: [326, 234], 12: [186, 234], 13: [366, 326], 14: [147, 326], 15: [418, 436], 16: [90, 436], 19: [420, 478], 20: [84, 478], 23: [294, 466], 24: [216, 466], 25: [294, 600], 26: [218, 600], 27: [293, 742], 28: [217, 742], 31: [303, 788], 32: [207, 788] })
export const DEMO_PHOTOS: Photo[] = [
  { id: 'demo-a', name: 'Modelo A', w: 1232, h: 1664, pose: A, demo: true, url: B + 'modelo-a.webp', maskUrl: B + 'modelo-a-mask.png', updatedAt: 0 },
  { id: 'demo-b', name: 'Modelo B', w: 1232, h: 1664, pose: C, demo: true, url: B + 'modelo-b.webp', maskUrl: B + 'modelo-b-mask.png', updatedAt: 0 },
]
