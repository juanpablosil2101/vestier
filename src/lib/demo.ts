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
// posturas detectadas con el modelo real sobre las fotos de muestra
const mk = (a: number[][]) => ({ pts: a.map(([x, y, v]) => ({ x, y, v })) })
const A = mk([[0.5905,0.1491,1],[0.6052,0.1314,1],[0.6151,0.1314,1],[0.625,0.1314,1],[0.5759,0.131,1],[0.566,0.1306,1],[0.5561,0.1303,1],[0.638,0.1398,1],[0.5416,0.1386,1],[0.6083,0.1694,1],[0.5718,0.1688,1],[0.7163,0.2569,1],[0.4635,0.256,1],[0.7791,0.3946,1],[0.4142,0.3931,0.98],[0.8474,0.5186,1],[0.3179,0.5075,0.98],[0.8752,0.5543,0.99],[0.2842,0.5386,0.96],[0.8658,0.5535,0.99],[0.2848,0.5391,0.97],[0.8435,0.5415,0.99],[0.3094,0.5293,0.96],[0.6517,0.5264,1],[0.5131,0.5244,1],[0.6695,0.7205,1],[0.5127,0.7207,1],[0.671,0.8857,1],[0.5042,0.8834,1],[0.6582,0.906,0.94],[0.5135,0.9028,0.91],[0.691,0.9581,0.99],[0.4914,0.9564,0.99]])
const C = mk([[0.4121,0.1801,1],[0.426,0.1628,1],[0.4353,0.1626,1],[0.4445,0.1625,1],[0.398,0.1627,1],[0.3888,0.1624,1],[0.3796,0.1621,1],[0.4571,0.1694,1],[0.3666,0.1692,1],[0.4294,0.1987,1],[0.3953,0.1985,1],[0.533,0.2794,1],[0.2963,0.2817,1],[0.5835,0.4166,1],[0.2512,0.4178,0.99],[0.6607,0.5311,1],[0.153,0.5285,0.98],[0.6911,0.5614,0.99],[0.1175,0.5569,0.96],[0.6865,0.5636,0.99],[0.1179,0.5588,0.97],[0.664,0.553,0.99],[0.1421,0.5491,0.96],[0.4808,0.5257,1],[0.3498,0.525,1],[0.4756,0.7224,0.99],[0.3481,0.7227,0.99],[0.4762,0.8887,0.99],[0.3376,0.8911,0.99],[0.4686,0.9061,0.88],[0.3419,0.9072,0.8],[0.4733,0.9608,0.99],[0.3507,0.9653,0.98]])
export const DEMO_PHOTOS: Photo[] = [
  { id: 'demo-a', name: 'Modelo A', w: 1232, h: 1664, pose: A, demo: true, url: B + 'modelo-a.webp', maskUrl: B + 'modelo-a-mask.png', updatedAt: 0 },
  { id: 'demo-b', name: 'Modelo B', w: 1232, h: 1664, pose: C, demo: true, url: B + 'modelo-b.webp', maskUrl: B + 'modelo-b-mask.png', updatedAt: 0 },
]
