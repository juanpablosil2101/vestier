import type { Adj, Cat, P2, Pose } from './types'
/**
 * Ajuste de prendas: 1) lee la silueta (máscara alfa) y ubica puntos clave de la prenda;
 * 2) los lleva a los puntos del cuerpo (MediaPipe Pose); 3) deforma una malla con mínimos
 * cuadrados móviles (Schaefer 2006) para que mangas y piernas sigan la postura.
 */
export interface Keys {
  w: number; h: number; kind: 'top' | 'legs' | 'skirt' | 'dress' | 'pair' | 'box'
  tip?: [P2, P2]; arm?: [P2, P2]; hem?: [P2, P2]; mid?: [P2, P2]; strap?: boolean; bust?: number
  sleeve?: [Sleeve | null, Sleeve | null]
  waist?: [P2, P2]; hip?: [P2, P2]; crotch?: P2
  leg?: Strip[]; neck?: [P2, P2]; edge?: [number, number][]
  halves?: [number, number, number, number][]
}
/** Tira de tela: bordes interior y exterior muestreados del arranque (t=0) a la punta (t=1). */
type Strip = [P2, P2][]
interface Sleeve { sec: Strip; y0: number }
type Run = [number, number]

export function analyze(a: Uint8ClampedArray, w: number, h: number, cat: Cat): Keys {
  const on = (x: number, y: number) => a[(y * w + x) * 4 + 3] > 110
  const minLen = Math.max(2, w * .018), minGap = Math.max(1, w * .008)
  const rows: Run[][] = [], raw: Run[][] = [] // raw conserva hasta las tiras más finas
  for (let y = 0; y < h; y++) {
    const r: Run[] = []; let s = -1
    for (let x = 0; x <= w; x++) {
      const v = x < w && on(x, y)
      if (v && s < 0) s = x
      if (!v && s >= 0) { if (r.length && s - r[r.length - 1][1] < minGap) r[r.length - 1][1] = x - 1; else r.push([s, x - 1]); s = -1 }
    }
    raw.push(r); rows.push(r.filter(q => q[1] - q[0] >= minLen))
  }
  const topAt = (x: number) => { x = Math.max(0, Math.min(w - 1, Math.round(x))); for (let y = 0; y < h; y++) if (on(x, y)) return y; return 0 }
  const ext = (y: number): Run => { const r = rows[Math.max(0, Math.min(h - 1, Math.round(y)))]; return r.length ? [r[0][0], r[r.length - 1][1]] : [w * .1, w * .9] }
  const base = { w, h }

  if (cat === 'calzado') {
    // separa el par buscando la columna más vacía cerca del centro
    const col = Array.from({ length: w }, (_, x) => { let n = 0; for (let y = 0; y < h; y++) if (on(x, y)) n++; return n })
    let c = -1, m = 1e9
    for (let x = Math.floor(w * .35); x < w * .65; x++) if (col[x] < m) { m = col[x]; c = x }
    if (m > h * .06) return { ...base, kind: 'box' }
    const bb = (x0: number, x1: number): [number, number, number, number] => { let l = x1, r = x0, t = h, b = 0; for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (on(x, y)) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y } return [l, t, r, b] }
    return { ...base, kind: 'pair', halves: [bb(0, c), bb(c, w)] }
  }
  if (cat === 'pantalon' || cat === 'falda') {
    const wy = Math.round(h * .03), W = ext(wy)
    let yc = -1
    if (cat === 'pantalon') for (let y = h - 2; y > h * .15; y--) if (rows[y].length === 1 && rows[y][0][1] - rows[y][0][0] > w * .4) { yc = y; break }
    if (yc > 0 && yc < h * .93) {
      const cx = (() => { for (let y = yc + 1; y < Math.min(h, yc + h * .1); y++) if (rows[y].length >= 2) return (rows[y][0][1] + rows[y][1][0]) / 2; return w / 2 })()
      const H = ext(yc), at = (y: number) => { let r = rows[Math.round(y)]; for (let q = y; r.length < 2 && q > yc; q--) r = rows[Math.round(q)]; return r.length >= 2 ? [r[0], r[r.length - 1]] : [[W[0], cx - 2], [cx + 2, W[1]]] as Run[] }
      const N = 12, leg: Strip[] = [[], []]
      for (let q = 0; q <= N; q++) {
        const y = yc + (h - 1 - yc) * q / N, r = q === N ? at(h * .94) : at(Math.max(y, yc + 2))
        leg[0].push([[q ? r[0][1] : cx, y], [q ? r[0][0] : H[0], y]]); leg[1].push([[q ? r[1][0] : cx, y], [q ? r[1][1] : H[1], y]]) // [interior, exterior]
      }
      return { ...base, kind: 'legs', waist: [[W[0], wy], [W[1], wy]], hip: [[H[0], yc], [H[1], yc]], crotch: [cx, yc], leg }
    }
    const M = ext(h * .4), E = ext(h * .95)
    return { ...base, kind: 'skirt', waist: [[W[0], wy], [W[1], wy]], mid: [[M[0], h * .4], [M[1], h * .4]], hem: [[E[0], h * .95], [E[1], h * .95]] }
  }
  if (cat === 'top' || cat === 'capa' || cat === 'vestido') {
    const dress = cat === 'vestido'
    const low = ext(h * .7), cx = (() => { const r = rows[Math.round(h * .7)]; const big = r.length ? r.reduce((m, q) => q[1] - q[0] > m[1] - m[0] ? q : m) : low; return (big[0] + big[1]) / 2 })()
    const torso = (y: number): Run => { const r = rows[Math.max(0, Math.min(h - 1, Math.round(y)))]; return r.find(q => q[0] <= cx && q[1] >= cx) ?? r.reduce((m, q) => q[1] - q[0] > m[1] - m[0] ? q : m, [cx - w * .2, cx + w * .2] as Run) }
    const side = (s: 0 | 1, y: number): Run | null => { const t = torso(y), r = rows[y].filter(q => s ? q[0] > t[1] : q[1] < t[0]); return r.length ? (s ? r[r.length - 1] : r[0]) : null }
    const sl: (Sleeve | null)[] = [null, null], armpit: P2[] = []
    const hold = Math.max(4, Math.round(h * .03))
    for (const s of [0, 1] as const) {
      let y0 = -1
      for (let y = Math.round(h * .16); y < h * .94; y++) { let ok = true; for (let q = 0; q < hold; q++) if (y + q >= h || !side(s, y + q)) { ok = false; break } if (ok) { y0 = y; break } }
      if (y0 < 0) { const y = h * (dress ? .2 : .3), t = ext(y); armpit[s] = [t[s], y]; continue }
      let y1 = y0; while (y1 + 1 < h && side(s, y1 + 1)) y1++
      const ax = torso(y0 + 1)[s], ty = topAt(ax)
      // manga pegada al torso: no hay hueco arriba, se estima la sisa
      const ay = Math.min(y0, Math.max(ty + h * .26, h * .34)); armpit[s] = [ax, ay]
      const inner = (y: number) => { const r = y >= y0 ? side(s, Math.min(y1, Math.round(y))) : null; return r ? r[s ? 0 : 1] : ax }
      const oy = y1 - (y1 - ty) * .05, N = 12, sec: Strip = []
      for (let q = 0; q <= N; q++) { const t = q / N, yi = ay + (y1 - ay) * t, yo = ty + (oy - ty) * t; sec.push([[inner(yi), yi], [q ? ext(yo)[s] : ax, yo]]) }
      sl[s] = { sec, y0 }
    }
    const hy = h * (dress ? .96 : .95), E = torso(hy), M = torso((armpit[0][1] + hy) / 2)
    const first = raw.findIndex(r => r.length > 0), top = raw.slice(first, first + Math.round(h * .07)), two = top.filter(r => r.length === 2 && r[0][1] - r[0][0] < w * .16 && r[1][1] - r[1][0] < w * .16 && r[1][0] - r[0][1] > w * .25), r2 = two[0]
    const strap = !sl[0] && !sl[1] && two.length > top.length * .5
    // dónde terminan las tiras y empieza el escote
    let bust = first; if (strap) while (bust < h * .4 && !(rows[bust].length && rows[bust][0][1] - rows[bust][0][0] > w * .06)) bust++
    let tip: [P2, P2]
    if (strap) tip = [[(r2[0][0] + r2[0][1]) / 2, first], [(r2[1][0] + r2[1][1]) / 2, first]]
    else {
      const inx = w * .012, l = armpit[0][0] - inx * (sl[0] ? 1 : -2), r = armpit[1][0] + inx * (sl[1] ? 1 : -2)
      tip = [[l, topAt(l)], [r, topAt(r)]]
    }
    const hi = (x0: number, x1: number): P2 => { let m: P2 = [x0, 1e9]; for (let x = Math.round(x0); x <= x1; x++) { const y = topAt(x); if (y < m[1]) m = [x, y] } return m }
    // cuello simétrico respecto al centro de los hombros, para no torcer los cuellos de camisa
    const nc = (tip[0][0] + tip[1][0]) / 2, n0 = hi(tip[0][0], nc - w * .03), n1 = hi(nc + w * .03, tip[1][0]), nh = Math.max(w * .07, (n1[0] - n0[0]) / 2), ny = (topAt(nc - nh) + topAt(nc + nh)) / 2
    const neck: [P2, P2] | undefined = strap ? undefined : [[nc - nh, ny], [nc + nh, ny]]
    const edge: [number, number][] = Array.from({ length: 41 }, (_, i) => { const y = Math.min(h - 1, i / 40 * h), t = torso(rows[Math.round(y)].length ? y : hy); return [t[0], t[1]] })
    return { ...base, kind: dress ? 'dress' : 'top', neck, edge, tip, arm: [armpit[0], armpit[1]], hem: [[E[0], hy], [E[1], hy]], mid: [[M[0], (armpit[0][1] + hy) / 2], [M[1], (armpit[0][1] + hy) / 2]], sleeve: [sl[0], sl[1]], strap, bust }
  }
  return { ...base, kind: 'box' }
}

/* ---------- cuerpo ---------- */
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]], add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k]
const len = (a: P2) => Math.hypot(a[0], a[1]), dist = (a: P2, b: P2) => len(sub(a, b)), mixp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const unit = (a: P2): P2 => { const l = len(a) || 1; return [a[0] / l, a[1] / l] }
/** Punto y dirección a una distancia d sobre una polilínea (extrapola el último tramo). */
function along(pl: P2[], d: number): { p: P2; t: P2 } {
  for (let i = 0; i < pl.length - 1; i++) { const L = dist(pl[i], pl[i + 1]); if (d <= L || i === pl.length - 2) return { p: add(pl[i], unit(sub(pl[i + 1], pl[i])), d), t: unit(sub(pl[i + 1], pl[i])) }; d -= L }
  return { p: pl[0], t: [0, 1] }
}
export interface Body {
  sh: [P2, P2]; el: [P2, P2]; wr: [P2, P2]; hand: [P2, P2]; hip: [P2, P2]; kn: [P2, P2]; an: [P2, P2]; toe: [P2, P2]
  eye: [P2, P2]; ear: [P2, P2]; nose: P2; sw: number; bw: number; T: number; H: number; u: P2; n: P2; sc: P2; hc: P2; armOk: [boolean, boolean]; legOk: boolean; W: number; Hh: number
}
export function body(pose: Pose, W: number, H: number): Body {
  const p = (i: number): P2 => [pose.pts[i].x * W, pose.pts[i].y * H], v = (i: number) => pose.pts[i].v
  // índice 0 = lado izquierdo de la imagen
  const flip = p(11)[0] < p(12)[0]
  const pr = (l: number, r: number): [P2, P2] => flip ? [p(l), p(r)] : [p(r), p(l)]
  const sh = pr(11, 12), hip = pr(23, 24), sc = mixp(sh[0], sh[1], .5), hc = mixp(hip[0], hip[1], .5)
  const eye = pr(2, 5), an = pr(27, 28), toe = pr(31, 32)
  const sw = dist(sh[0], sh[1]), T = Math.max(dist(sc, hc), sw * .85)
  const feet = Math.max(toe[0][1], toe[1][1], an[0][1], an[1][1]), full = Math.max(feet - (eye[0][1] + eye[1][1]) / 2, T * 2.2) / .93
  const ids = flip ? [[13, 15], [14, 16]] : [[14, 16], [13, 15]]
  return { sh, el: pr(13, 14), wr: pr(15, 16), hand: pr(19, 20), hip, kn: pr(25, 26), an, toe, eye, ear: pr(7, 8), nose: p(0), sw, bw: Math.max(dist(hip[0], hip[1]) * 1.86, sw * .68), T, H: full, u: unit(sub(sh[1], sh[0])), n: unit(sub(hc, sc)), sc, hc, armOk: [v(ids[0][0]) > .35, v(ids[1][0]) > .35], legOk: v(25) > .35 && v(26) > .35 && v(27) > .25, W, Hh: H }
}
export const pxPerCm = (b: Body, heightCm?: number) => heightCm ? b.H / heightCm : 0

type Pair = [P2, P2]
const boxPairs = (k: Keys, c: P2, w: number, h: number, rot = 0): Pair[] => {
  const co = Math.cos(rot), si = Math.sin(rot)
  return ([[0, 0], [1, 0], [0, 1], [1, 1]] as P2[]).map(([x, y]) => { const dx = (x - .5) * w, dy = (y - .5) * h; return [[x * k.w, y * k.h], [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]] })
}
/** Sin medidas reales, la prenda es de tu talla: lo que sobra del cuerpo se recoge y conserva solo parte de su holgura. */
const snug = (v: number, body: number, k = .35) => v <= body ? body : body + (v - body) * k
export function targets(k: Keys, b: Body, cat: Cat, opt: { cm?: number; ppc?: number; ease?: number } = {}): Pair[] {
  const out: Pair[] = [], ease = opt.ease ?? 1
  const real = (gw: number) => opt.cm && opt.ppc ? opt.cm * opt.ppc / gw : 0
  if ((k.kind === 'top' || k.kind === 'dress') && k.tip && k.arm && k.hem) {
    const gs = mixp(k.tip[0], k.tip[1], .5), gw = Math.abs(k.tip[1][0] - k.tip[0][0]), gChest = Math.abs(k.arm[1][0] - k.arm[0][0])
    const over = cat === 'capa' ? 1.07 : 1
    let s = k.strap ? b.sw * 1.07 / gChest : b.sw * 1.27 * over / gw
    s = (real(gChest) || s) * ease
    const C = add(b.sc, b.n, k.strap ? -b.sw * .02 : -b.sw * (cat === 'capa' ? .13 : .085))
    // el largo se modera para que un corte normal no quede ni recortado ni a la rodilla
    let sy = s; const L = (k.hem[0][1] - gs[1]) * s
    if (k.kind === 'top' && !opt.cm) sy = s * Math.max(.8, Math.min(1.28, Math.max(b.T * 1.24, Math.min(b.T * 1.54, L)) / L))
    if (k.kind === 'dress' && b.legOk) sy = s * Math.min(1, (b.an[0][1] - C[1] - (k.strap ? b.sw * .3 : 0)) / L)
    // vestido de tiras: el escote cae sobre el pecho y las tiras suben hasta el hombro
    const drop = k.strap ? b.sw * .2 - ((k.bust ?? 0) - gs[1]) * sy : 0, m = (p: P2): P2 => add(add(C, b.u, (p[0] - gs[0]) * s), b.n, (p[1] - gs[1]) * sy + drop)
    const tip: [P2, P2] = k.strap ? [add(m(k.tip[0]), b.u, 0), m(k.tip[1])] : [m(k.tip[0]), m(k.tip[1])]
    if (k.strap) for (const i of [0, 1]) tip[i] = add(add(b.sh[i], b.u, (i ? -1 : 1) * b.sw * .2), b.n, -b.sw * .1)
    out.push([k.tip[0], tip[0]], [k.tip[1], tip[1]], [k.arm[0], m(k.arm[0])], [k.arm[1], m(k.arm[1])], [k.hem[0], m(k.hem[0])], [k.hem[1], m(k.hem[1])])
    if (k.strap && k.bust) for (const i of [0, 1]) { const p: P2 = [k.tip[i][0], k.bust], q = m(p); out.push([p, mixp(add(add(b.sc, b.u, (i ? 1 : -1) * b.sw * .34), b.n, b.sw * .2), q, .25)]) }
    if (k.neck) {
      const rise = (gs[1] - (k.neck[0][1] + k.neck[1][1]) / 2) * s, up = b.sw * (rise > b.sw * .42 ? .44 : Math.max(cat === 'capa' ? .32 : .25, Math.min(cat === 'capa' ? .35 : .29, rise / b.sw)))
      const half = Math.max(b.sw * (cat === 'capa' ? .23 : .17), Math.min(b.sw * .27, Math.abs(k.neck[1][0] - k.neck[0][0]) * s / 2))
      for (const i of [0, 1]) out.push([k.neck[i], add(add(b.sc, b.u, (i ? 1 : -1) * half), b.n, -up)])
    }
    if (k.mid) for (const i of [0, 1] as const) {
      const wide = (p: P2, f: number) => add(add(C, b.u, (i ? 1 : -1) * (opt.cm ? Math.max(Math.abs((p[0] - gs[0]) * s), b.bw * f) : snug(Math.abs((p[0] - gs[0]) * s), b.bw * f, .6))), b.n, (p[1] - gs[1]) * sy + drop)
      out.push([k.mid[i], wide(k.mid[i], k.kind === 'dress' ? .53 : .45)])
      const hi = out.findIndex(o => o[0] === k.hem![i]); if (k.kind === 'top') out[hi][1] = wide(k.hem[i], .52)
    }
    return out
  }
  if (k.waist) {
    const gw = Math.abs(k.waist[1][0] - k.waist[0][0]), c0 = mixp(k.waist[0], k.waist[1], .5)
    let s = (real(gw) || b.bw * .98 / gw) * ease
    if (k.kind === 'legs' && k.crotch && k.hip && k.leg) {
      const cr = add(b.hc, b.n, b.T * .2), rise = Math.min((k.crotch[1] - k.waist[0][1]) * s, b.T * .62), wc = add(cr, b.n, -rise)
      const hw = Math.max((k.hip[1][0] - k.hip[0][0]) * s, b.bw * .99) / 2
      return [[k.waist[0], add(wc, b.u, -gw * s / 2)], [k.waist[1], add(wc, b.u, gw * s / 2)], [k.crotch, cr], [k.hip[0], add(cr, b.u, -hw)], [k.hip[1], add(cr, b.u, hw)]]
    }
    const wc = add(b.hc, b.n, -b.T * .25), L = k.hem![0][1] * s, max = b.legOk ? (b.an[0][1] - wc[1]) : b.T * 2, sy = s * Math.min(1, max / L)
    const m = (p: P2, min = 0): P2 => { const dx = (p[0] - c0[0]) * s; return add(add(wc, b.u, Math.sign(dx) * Math.max(Math.abs(dx), min)), b.n, (p[1] - c0[1]) * sy) }
    return [[k.waist[0], m(k.waist[0])], [k.waist[1], m(k.waist[1])], [k.mid![0], m(k.mid![0], b.bw * .54)], [k.mid![1], m(k.mid![1], b.bw * .54)], [k.hem![0], m(k.hem![0])], [k.hem![1], m(k.hem![1])]]
  }
  const ed = Math.max(dist(b.ear[0], b.ear[1]), dist(b.eye[0], b.eye[1]) * 2.1), ec = mixp(b.eye[0], b.eye[1], .5), eu = unit(sub(b.eye[1], b.eye[0])), rot = Math.atan2(eu[1], eu[0]), dn: P2 = [-eu[1], eu[0]]
  const asp = k.h / k.w, srot = Math.atan2(b.u[1], b.u[0])
  if (cat === 'calzado') {
    if (k.kind === 'pair' && k.halves) {
      k.halves.forEach((q, i) => {
        const w = b.H * .09 * ease, h = w * (q[3] - q[1]) / Math.max(1, q[2] - q[0]), bot = Math.max(b.toe[i][1], b.an[i][1] + b.H * .045) + b.H * .002, cx = b.an[i][0] * .3 + b.toe[i][0] * .7
        out.push([[q[0], q[1]], [cx - w / 2, bot - h]], [[q[2], q[1]], [cx + w / 2, bot - h]], [[q[0], q[3]], [cx - w / 2, bot]], [[q[2], q[3]], [cx + w / 2, bot]])
      })
      return out
    }
    const c = mixp(b.toe[0], b.toe[1], .5), w = (dist(b.an[0], b.an[1]) + b.H * .13) * ease, h = w * asp
    return boxPairs(k, [c[0], c[1] + b.H * .012 - h / 2], w, h)
  }
  if (cat === 'gorra') { const w = ed * 1.34 * ease, h = Math.min(w * asp, w * .76); return boxPairs(k, add(ec, dn, -h / 2 + ed * .0), w, h, rot) }
  if (cat === 'gafas') { const w = ed * 1.02 * ease; return boxPairs(k, add(ec, dn, ed * .04), w, w * asp, rot) }
  if (cat === 'bolso') { const w = Math.min(b.sw * .82, b.H * .2 / asp * 1.1) * ease, h = w * asp, g = mixp(b.wr[1], b.hand[1], .75); return boxPairs(k, [g[0], g[1] + h / 2 - h * .05], w, h) }
  if (cat === 'cinturon') { const w = b.bw * 1.0 * ease; return boxPairs(k, add(b.hc, b.n, -b.T * .2), w, w * asp, srot) }
  if (cat === 'reloj') { const t = unit(sub(b.wr[0], b.el[0])), w = b.sw * .2 * ease; return boxPairs(k, add(b.wr[0], t, -b.sw * .03), w, Math.min(w * asp, w * 1.6), Math.atan2(t[1], t[0]) - Math.PI / 2) }
  if (cat === 'collar') { const w = b.sw * .5 * ease; return boxPairs(k, add(b.sc, b.n, w * asp / 2 - b.sw * .16), w, w * asp, srot) }
  const w = b.sw * .74 * ease; return boxPairs(k, add(b.sc, b.n, w * asp / 2 - b.sw * .28), w, w * asp, srot)
}

/* ---------- malla ---------- */
export const NX = 14, NY = 24
export interface Part { pos: Float32Array; uv: Float32Array }
const VN = (NX + 1) * (NY + 1) * 2
/** Mínimos cuadrados móviles (afín): devuelve la función de deformación prenda → cuerpo. */
function mls(k: Keys, pairs: Pair[]) {
  const S = 1 / Math.max(k.w, k.h), w = new Float64Array(pairs.length)
  return (vx: number, vy: number): P2 => {
    let W = 0, px = 0, py = 0, qx = 0, qy = 0
    pairs.forEach(([s, d], i) => { const q = ((s[0] - vx) * S) ** 2 + ((s[1] - vy) * S) ** 2, wi = w[i] = 1 / Math.max(1e-7, q ** 1.35); W += wi; px += wi * s[0]; py += wi * s[1]; qx += wi * d[0]; qy += wi * d[1] })
    px /= W; py /= W; qx /= W; qy /= W
    let a = 0, b = 0, d = 0, e = 0, f = 0, g = 0, h = 0
    pairs.forEach(([s, t], j) => { const x = s[0] - px, y = s[1] - py, X = t[0] - qx, Y = t[1] - qy, wi = w[j]; a += wi * x * x; b += wi * x * y; d += wi * y * y; e += wi * x * X; f += wi * x * Y; g += wi * y * X; h += wi * y * Y })
    const reg = (a + d) * 1e-3 + 1e-9; a += reg; d += reg
    const det = a * d - b * b, x = vx - px, y = vy - py, m0 = (x * d - y * b) / det, m1 = (y * a - x * b) / det
    return [m0 * e + m1 * g + qx, m0 * f + m1 * h + qy]
  }
}
const grid = (k: Keys, f: (c: number, r: number) => { s: P2; d: P2 }): Part => {
  const pos = new Float32Array(VN), uv = new Float32Array(VN); let i = 0
  for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++) { const { s, d } = f(c / NX, r / NY); uv[i] = s[0] / k.w; pos[i++] = d[0]; uv[i] = s[1] / k.h; pos[i++] = d[1] }
  return { pos, uv }
}
const pick = (st: Strip, t: number): [P2, P2] => { const x = Math.min(st.length - 1.001, Math.max(0, t * (st.length - 1))), i = Math.floor(x), f = x - i; return [mixp(st[i][0], st[i + 1][0], f), mixp(st[i][1], st[i + 1][1], f)] }
const bez = (a: P2, k: P2, b: P2, t: number): P2 => { const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2]; return mixp(mixp(a, c, t), mixp(c, b, t), t) }
const smooth = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)

/** Despiece de la prenda ya colocada sobre el cuerpo. Se dibuja en el orden devuelto. */
export function dress(k: Keys, b: Body, cat: Cat, opt: { cm?: number; ppc?: number; ease?: number } = {}, adj?: Adj): Part[] {
  const pairs = targets(k, b, cat, opt), F = mls(k, pairs), parts: Part[] = []
  if (k.kind === 'legs' && k.leg && k.crotch && k.hip) {
    const yc = k.crotch[1], cr = F(...k.crotch), s = dist(F(...k.waist![0]), F(...k.waist![1])) / dist(k.waist![0], k.waist![1])
    const Lg = k.h - yc
    k.leg.forEach((st, i) => {
      const sg = i ? 1 : -1, o0 = F(...k.hip![i]), c0 = mixp(cr, o0, .5)
      const an: P2 = b.legOk ? b.an[i] : add(c0, b.n, b.T * 1.7), kn0: P2 = b.legOk ? b.kn[i] : mixp(c0, an, .5), kn = mixp(mixp(c0, an, .48), kn0, .75)
      const full = dist(c0, kn) + dist(kn, an), reach = Lg * s > full * .7 ? 1.03 : Lg * s / full
      parts.push(grid(k, (c, r) => {
        const [I, O] = pick(st, r), q = r * reach, e = .01, p = bez(c0, kn, an, q), p2 = bez(c0, kn, an, q + e), t = unit(sub(p2, p)), nn: P2 = [t[1] * sg, -t[0] * sg]
        const lo = b.bw * (.49 - .27 * smooth(q * 1.05)), half = (opt.cm ? Math.max(dist(I, O) * s, lo) : snug(dist(I, O) * s, lo, .55)) / 2, j = smooth(r / .16), c1 = c * 1.03 - .03
        return { s: mixp(I, O, c1), d: mixp(mixp(cr, o0, c1), add(p, nn, (c1 * 2 - 1) * half), j) }
      }))
    })
    parts.push(grid(k, (c, r) => { const s: P2 = [c * k.w, r * (yc + k.h * .012)]; return { s, d: F(...s) } }))
  } else if (k.arm && k.sleeve && (k.sleeve[0] || k.sleeve[1])) {
    const s = dist(F(...k.arm[0]), F(...k.arm[1])) / dist(k.arm[0], k.arm[1])
    k.sleeve.forEach((sl, i) => {
      if (!sl) return
      const sg = i ? 1 : -1, I0 = F(...k.arm![i]), O0 = F(...k.tip![i])
      const start = add(mixp(I0, O0, .62), b.u, sg * b.sw * .02), pl = [start, b.el[i], b.wr[i], b.hand[i]]
      const e = sl.sec[sl.sec.length - 1], Lg = dist(mixp(...sl.sec[0], .5), mixp(...e, .5)), arm = dist(start, b.el[i]) + dist(b.el[i], b.wr[i])
      const long = Lg * s > arm * .62, total = long ? arm * 1.02 : Lg * s * 1.1
      const gd = unit(sub(mixp(...e, .5), mixp(...sl.sec[0], .5)))
      parts.push(grid(k, (c, r) => {
        const [I, O] = pick(sl.sec, r), c1 = c * 1.1 - .1, src = mixp(I, O, c1)
        if (!b.armOk[i]) return { s: src, d: F(...src) }
        const a = along(pl, r * total), z = along(pl, r * total + b.sw * .12), y = along(pl, Math.max(0, r * total - b.sw * .12)), t = unit(sub(z.p, y.p)) // tangente suavizada en el codo
        const p = mixp(a.p, mixp(z.p, y.p, .5), .5)
        let nn: P2 = [-t[1], t[0]]; if ((nn[0] * b.u[0] + nn[1] * b.u[1]) * sg < 0) nn = [-nn[0], -nn[1]]
        const wd = Math.abs((O[0] - I[0]) * gd[1] - (O[1] - I[1]) * gd[0]) * s, half = (opt.cm ? Math.max(wd, b.sw * (long ? .4 - .19 * r : .37)) : snug(wd, b.sw * (long ? .4 - .18 * r : .34), .4)) / 2
        return { s: src, d: mixp(mixp(I0, O0, c1), add(p, nn, (c1 * 2 - 1) * half), smooth(r / .42)) }
      }))
    })
    const E = k.edge!, sec = k.sleeve
    const side = (i: 0 | 1, y: number) => { // borde del torso: silueta donde hay hueco, línea de la sisa donde la manga va pegada
      const sl = sec[i]; if (!sl) return i ? k.w : 0
      const f = Math.min(39.99, y / k.h * 40), n = Math.floor(f), e = E[n][i] + (E[n + 1][i] - E[n][i]) * (f - n), a0 = k.arm![i][1], tp = Math.max(0, Math.min(1, (y - a0) / Math.max(1, sl.y0 - a0))), ov = k.w * .012 * (1 - tp * .8) * (i ? 1 : -1)
      return y >= sl.y0 + 2 ? e + ov : k.arm![i][0] + ov
    }
    parts.push(grid(k, (c, r) => { const y = r * k.h, l = side(0, y), q = side(1, y), s: P2 = [l + (q - l) * c, y]; return { s, d: F(...s) } }))
  } else parts.push(grid(k, (c, r) => { const s: P2 = [c * k.w, r * k.h]; return { s, d: F(...s) } }))
  if (adj) {
    let cx = 0, cy = 0; pairs.forEach(p => { cx += p[1][0]; cy += p[1][1] }); cx /= pairs.length; cy /= pairs.length
    const co = Math.cos(adj.r), si = Math.sin(adj.r)
    for (const { pos } of parts) for (let i = 0; i < pos.length; i += 2) { const dx = (pos[i] - cx) * adj.s, dy = (pos[i + 1] - cy) * adj.s * adj.sy; pos[i] = cx + dx * co - dy * si + adj.dx; pos[i + 1] = cy + dx * si + dy * co + adj.dy }
  }
  return parts
}
