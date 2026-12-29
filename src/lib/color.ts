import type { Color, Tone, Under } from './types'
export type Lab = [number, number, number]
export const hexToRgb = (h: string): [number, number, number] => { const n = parseInt(h.replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
export const rgbToHex = (r: number, g: number, b: number) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const lin = (c: number) => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
const f = (t: number) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
export function rgbToLab(r: number, g: number, b: number): Lab {
  const R = lin(r), G = lin(g), B = lin(b)
  const x = f((.4124 * R + .3576 * G + .1805 * B) / .95047), y = f(.2126 * R + .7152 * G + .0722 * B), z = f((.0193 * R + .1192 * G + .9505 * B) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
export const hexLab = (h: string) => rgbToLab(...hexToRgb(h))
export const dE = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const chroma = (l: Lab) => Math.hypot(l[1], l[2])
export const hue = (l: Lab) => (Math.atan2(l[2], l[1]) * 180 / Math.PI + 360) % 360
export const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }

const NAMES: [string, string][] = [
  ['#ffffff', 'blanco'], ['#f3ead8', 'crema'], ['#d8c3a0', 'beige'], ['#b98d5a', 'camel'], ['#7a4a2b', 'café'], ['#43291c', 'café oscuro'],
  ['#c9ccd0', 'gris claro'], ['#808488', 'gris'], ['#43474c', 'gris oscuro'], ['#131416', 'negro'],
  ['#1b2a4a', 'azul marino'], ['#3a4d63', 'azul mezclilla'], ['#4d6885', 'azul mezclilla'], ['#7891aa', 'azul mezclilla'], ['#2c4a78', 'azul índigo'], ['#5d86b5', 'azul medio'], ['#a9c8e6', 'azul claro'], ['#1f5fd0', 'azul rey'], ['#1f8a8c', 'verde azulado'],
  ['#4a5137', 'verde oliva'], ['#2f6b45', 'verde bosque'], ['#7fb069', 'verde claro'], ['#b8cbb0', 'verde salvia'],
  ['#6b1a2b', 'vino'], ['#c2242f', 'rojo'], ['#c0603f', 'terracota'], ['#ee7f2d', 'naranja'], ['#f0a58f', 'coral'], ['#e8b923', 'mostaza'], ['#f6e27a', 'amarillo'],
  ['#e9b7c4', 'rosado'], ['#d6408a', 'fucsia'], ['#6f4a8e', 'morado'], ['#c3b1dd', 'lila'],
]
const NLAB = NAMES.map(([h, n]) => [hexLab(h), n] as const)
export const colorName = (hex: string) => { const l = hexLab(hex); return NLAB.reduce((m, [q, n]) => { const d = dE(l, q); return d < m[0] ? [d, n] as [number, string] : m }, [1e9, ''] as [number, string])[1] }
export const isNeutral = (hex: string) => { const l = hexLab(hex), c = chroma(l), h = hue(l); return c < 13 || l[0] < 17 || (l[0] < 36 && h > 230 && h < 310 && c < 34) || (c < 34 && h > 55 && h < 95) }

/** Colores dominantes: k-means en Lab sobre los píxeles opacos. */
export function dominant(px: Uint8ClampedArray, k = 4): Color[] {
  const S: Lab[] = []; const step = Math.max(4, Math.floor(px.length / 4 / 6000)) * 4
  for (let i = 0; i < px.length; i += step) if (px[i + 3] > 200) S.push(rgbToLab(px[i], px[i + 1], px[i + 2]))
  if (!S.length) return [{ hex: '#888888', name: 'gris', p: 1 }]
  S.sort((a, b) => a[0] - b[0])
  let C = Array.from({ length: k }, (_, i) => S[Math.floor((i + .5) * S.length / k)].slice() as Lab)
  let own = new Int8Array(S.length)
  for (let it = 0; it < 14; it++) {
    const sum = C.map(() => [0, 0, 0, 0])
    S.forEach((s, i) => { let b = 0, m = 1e9; C.forEach((c, j) => { const d = dE(s, c); if (d < m) { m = d; b = j } }); own[i] = b; const q = sum[b]; q[0] += s[0]; q[1] += s[1]; q[2] += s[2]; q[3]++ })
    C = C.map((c, j) => sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c)
  }
  const n = C.map((_, j) => own.reduce((a, o) => a + (o === j ? 1 : 0), 0) / S.length)
  const out: Color[] = []
  C.map((c, j) => ({ hex: labHex(c), p: n[j] })).sort((a, b) => b.p - a.p).forEach(c => {
    const name = colorName(c.hex), same = out.find(o => o.name === name || dE(hexLab(o.hex), hexLab(c.hex)) < 14)
    if (same) same.p += c.p; else if (c.p > .07) out.push({ ...c, name })
  })
  return out.sort((a, b) => b.p - a.p).slice(0, 3)
}
export function labRgb([L, a, b]: Lab): [number, number, number] {
  const y = (L + 16) / 116, x = a / 500 + y, z = y - b / 200, g = (t: number) => t ** 3 > .008856 ? t ** 3 : (t - 16 / 116) / 7.787
  const X = g(x) * .95047, Y = g(y), Z = g(z) * 1.08883
  const q = (v: number) => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - .055)
  return [q(3.2406 * X - 1.5372 * Y - .4986 * Z), q(-.9689 * X + 1.8758 * Y + .0415 * Z), q(.0557 * X - .204 * Y + 1.057 * Z)]
}
export const labHex = (l: Lab) => rgbToHex(...labRgb(l))

/* ---------- tono de piel ---------- */
/** Escala Monk Skin Tone (Ellis Monk / Google, CC BY 4.0). */
export const MONK = ['#f6ede4', '#f3e7db', '#f7ead0', '#eadaba', '#d7bd96', '#a07e56', '#825c43', '#604134', '#3a312a', '#292420']
export const itaGroup = (ita: number) => ita > 55 ? 'muy claro' : ita > 41 ? 'claro' : ita > 28 ? 'intermedio' : ita > 10 ? 'trigueño' : ita > -30 ? 'moreno' : 'oscuro'
export function toneFromLab(l: Lab, hairL?: number, hair?: string): Tone {
  const ita = Math.atan2(l[0] - 50, l[2]) * 180 / Math.PI
  const monk = MONK.reduce((m, h, i) => { const d = dE(l, hexLab(h)); return d < m[0] ? [d, i + 1] : m }, [1e9, 1])[1]
  const h = hue(l), under: Under = h > 62 ? 'calido' : h < 50 ? 'frio' : 'neutro'
  const gap = hairL == null ? 35 : Math.abs(l[0] - hairL)
  return { hex: labHex(l), L: l[0], a: l[1], b: l[2], ita, group: itaGroup(ita), monk, under, hair, contrast: gap > 45 ? 'alto' : gap > 24 ? 'medio' : 'bajo' }
}
type Sw = [string, string]
const PAL: Record<Under, { best: Sw[]; care: Sw[]; metal: string }> = {
  calido: { best: [['#c0603f', 'Terracota'], ['#4a5137', 'Oliva'], ['#d99a1c', 'Mostaza'], ['#f3ead8', 'Crema'], ['#b98d5a', 'Camel'], ['#1f7a78', 'Petróleo'], ['#8a2f24', 'Ladrillo'], ['#e98a6b', 'Coral'], ['#2f6b45', 'Bosque'], ['#5a3a26', 'Chocolate']], care: [['#c9c4e8', 'Lila helado'], ['#f7b9d6', 'Rosa chicle'], ['#9aa3ad', 'Gris azulado']], metal: 'dorado' },
  neutro: { best: [['#1b2a4a', 'Marino'], ['#6b1a2b', 'Vino'], ['#3f7d6b', 'Jade'], ['#f4efe6', 'Marfil'], ['#c98a8f', 'Rosa viejo'], ['#5d86b5', 'Azul medio'], ['#8c7a63', 'Topo'], ['#4a5137', 'Oliva'], ['#c0603f', 'Terracota'], ['#6f5a86', 'Ciruela']], care: [['#e6ff3d', 'Neón'], ['#ff7a00', 'Naranja puro'], ['#ff2fa0', 'Fucsia neón']], metal: 'dorado y plateado' },
  frio: { best: [['#1f3fa8', 'Azul rey'], ['#6b1a2b', 'Vino'], ['#0f6b5a', 'Esmeralda'], ['#ffffff', 'Blanco puro'], ['#1b2a4a', 'Marino'], ['#a3265f', 'Frambuesa'], ['#6f4a8e', 'Morado'], ['#9fc3e6', 'Azul hielo'], ['#43474c', 'Grafito'], ['#d9a3b8', 'Rosa frío']], care: [['#d99a1c', 'Mostaza'], ['#ee7f2d', 'Naranja'], ['#b98d5a', 'Camel']], metal: 'plateado' },
}
export function palette(t: Tone) {
  const p = PAL[t.under]
  // El contraste con la piel ordena: contraste alto favorece colores alejados en luminosidad; bajo, cercanos.
  const want = t.contrast === 'alto' ? 45 : t.contrast === 'medio' ? 32 : 22
  const best = [...p.best].sort((a, b) => Math.abs(Math.abs(hexLab(a[0])[0] - t.L) - want) - Math.abs(Math.abs(hexLab(b[0])[0] - t.L) - want))
  return { best, care: p.care, metal: p.metal }
}
/** 0…1: qué tanto favorece un color cerca del rostro. */
export function flatter(hex: string, t?: Tone) {
  if (!t) return .6
  const l = hexLab(hex), P = PAL[t.under]
  const near = Math.min(...P.best.map(s => dE(l, hexLab(s[0])))), far = Math.min(...P.care.map(s => dE(l, hexLab(s[0]))))
  const skin = dE(l, [t.L, t.a, t.b])
  let s = .5 + .4 * Math.exp(-near / 22) - .35 * Math.exp(-far / 16)
  if (skin < 14) s -= .25                    // se confunde con la piel
  if (chroma(l) < 8) s = Math.max(s, .58)    // neutros puros: seguros
  return Math.max(0, Math.min(1, s))
}
