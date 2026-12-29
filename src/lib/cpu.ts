import { NX, NY, type Body, type Part } from './fit'
import { canvas, ctx } from './img'
/** Mismo espejo sin GPU: malla dibujada por triángulos en Canvas 2D. Entra solo si el equipo no ofrece WebGL2. */
export interface Layer2 { id: string; tex: any; parts: Part[]; p: number; a: number; order: number; c?: { parts: Part[]; cv: HTMLCanvasElement; box: number[] } }
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
export class Mirror2D {
  readonly cpu = true; W = 1; H = 1; photo?: any; mask?: any; hasMask = false; hands = [0, 0, 0, 0]; handR = 0; neck = [0, 0, 1, 1]; neckDepth = 0; light = 1; headOver = true; layers: Layer2[] = []; live = false
  private g: CanvasRenderingContext2D; private over: { key: any; mk: any; cv: HTMLCanvasElement } | null = null
  constructor(public cv: HTMLCanvasElement) { this.g = cv.getContext('2d')! }
  size(w: number, h: number) { this.W = w; this.H = h; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h } }
  tex(src: any, _into?: any, _mip?: boolean) { return src }
  free(_t?: any) { }
  bodyZones(b: Body) { this.hands = [...b.hand[0], ...b.hand[1]]; this.handR = b.sw * .3; this.neck = [b.sc[0] - b.n[0] * b.sw * .24, b.sc[1] - b.n[1] * b.sw * .24, b.sw * .23, b.sw * .12]; this.neckDepth = b.sw * .13; this.over = null }
  /** Partes del cuerpo por delante de la ropa: manos, cuello, rostro y pelo. */
  private front() {
    if (this.over && this.over.key === this.photo && this.over.mk === this.mask) return this.over.cv
    const { W, H, neck: n } = this, c = canvas(W, H), g = ctx(c), m = canvas(W, H), mg = ctx(m); mg.imageSmoothingQuality = 'high'; mg.drawImage(this.mask, 0, 0, W, H); g.drawImage(this.photo, 0, 0, W, H)
    const D = g.getImageData(0, 0, W, H), M = mg.getImageData(0, 0, W, H).data, h = this.hands, R = this.handR
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const r = M[i] / 255, k = M[i + 1] / 255, dx = (x - n[0]) / n[2], dy = y - n[1], lim = this.neckDepth * (1 - dx * dx * 1.15)
      let a = dy <= lim + n[3] ? sm(.35, .75, r) : 0
      if (Math.abs(dx) < 1 && dy > -n[3] * 3) a = Math.max(a, sm(.35, .75, Math.max(r, k)) * (1 - sm(.92, 1, Math.abs(dx))) * (1 - sm(lim - 2, lim + 1.5, dy)))
      const d = Math.min(Math.hypot(x - h[0], y - h[1]), Math.hypot(x - h[2], y - h[3])); if (d < R) a = Math.max(a, sm(.35, .75, k) * (1 - sm(R * .8, R, d)))
      D.data[i + 3] = a * 255
    }
    g.putImageData(D, 0, 0); this.over = { key: this.photo, mk: this.mask, cv: c }; return c
  }
  private bake(l: Layer2) {
    if (l.c?.parts === l.parts) return l.c
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const { pos } of l.parts) for (let i = 0; i < pos.length; i += 2) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]) }
    x0 = Math.max(-this.W, Math.floor(x0) - 2); y0 = Math.max(-this.H, Math.floor(y0) - 2); x1 = Math.min(this.W * 2, x1 + 3); y1 = Math.min(this.H * 2, y1 + 3)
    const cv = canvas(Math.max(1, x1 - x0), Math.max(1, y1 - y0)), g = cv.getContext('2d')!, T = l.tex, tw = T.width, th = T.height, st = this.live ? 2 : 1
    for (const { pos, uv } of l.parts) for (let r = 0; r < NY; r += st) for (let c = 0; c < NX; c += st) {
      const a = r * (NX + 1) + c, b = a + st, d = a + st * (NX + 1), e = d + st
      tri(a, b, d); tri(b, e, d)
      function tri(i: number, j: number, k: number) {
        const X = [pos[i * 2] - x0, pos[j * 2] - x0, pos[k * 2] - x0], Y = [pos[i * 2 + 1] - y0, pos[j * 2 + 1] - y0, pos[k * 2 + 1] - y0], u = [uv[i * 2] * tw, uv[j * 2] * tw, uv[k * 2] * tw], v = [uv[i * 2 + 1] * th, uv[j * 2 + 1] * th, uv[k * 2 + 1] * th]
        const D = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); if (Math.abs(D) < 1e-6) return
        const A = ((X[1] - X[0]) * (v[2] - v[0]) - (X[2] - X[0]) * (v[1] - v[0])) / D, C = ((X[2] - X[0]) * (u[1] - u[0]) - (X[1] - X[0]) * (u[2] - u[0])) / D, B = ((Y[1] - Y[0]) * (v[2] - v[0]) - (Y[2] - Y[0]) * (v[1] - v[0])) / D, E = ((Y[2] - Y[0]) * (u[1] - u[0]) - (Y[1] - Y[0]) * (u[2] - u[0])) / D
        const mx = (X[0] + X[1] + X[2]) / 3, my = (Y[0] + Y[1] + Y[2]) / 3
        g.save(); g.beginPath()
        for (let q = 0; q < 3; q++) { const dx = X[q] - mx, dy = Y[q] - my, L = Math.hypot(dx, dy) || 1, s = 1 + 1.1 / L; q ? g.lineTo(mx + dx * s, my + dy * s) : g.moveTo(mx + dx * s, my + dy * s) } // se agranda un poco para cerrar uniones
        g.clip(); g.setTransform(A, B, C, E, X[0] - A * u[0] - C * v[0], Y[0] - B * u[0] - E * v[0])
        const sx = Math.max(0, Math.floor(Math.min(...u)) - 2), sy = Math.max(0, Math.floor(Math.min(...v)) - 2), sw = Math.min(tw, Math.ceil(Math.max(...u)) + 2) - sx, sh = Math.min(th, Math.ceil(Math.max(...v)) + 2) - sy
        if (sw > 0 && sh > 0) g.drawImage(T, sx, sy, sw, sh, sx, sy, sw, sh); g.restore()
      }
    }
    return l.c = { parts: l.parts, cv, box: [x0, y0] }
  }
  render() {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.W, this.H); if (!this.photo) return; g.drawImage(this.photo, 0, 0, this.W, this.H)
    const L = [...this.layers].sort((a, b) => a.order - b.order), put = (l: Layer2) => {
      if (!l.parts.length || l.p <= 0 || l.a <= 0) return; const { cv, box } = this.bake(l), e = 1 - (1 - l.p) ** 3, k = .72 + .28 * e, w = cv.width * k
      g.save(); g.globalAlpha = l.a * Math.min(1, l.p * 4); g.shadowColor = '#17242e55'; g.shadowBlur = this.live ? 0 : this.W * .008; g.shadowOffsetY = this.live ? 0 : this.H * .003
      g.drawImage(cv, box[0] + (cv.width - w) / 2, box[1] - (1 - e) * cv.height * .3, w, cv.height); g.restore()
    }
    L.filter(l => l.order < 9 || l.order === 12).forEach(put); if (this.mask && this.hasMask && L.length) g.drawImage(this.front(), 0, 0); L.filter(l => l.order >= 9 && l.order < 12).forEach(put)
  }
  blob(type = 'image/jpeg', q = .92) { this.render(); return new Promise<Blob>((ok, no) => this.cv.toBlob(b => b ? ok(b) : no(new Error('No se pudo exportar la imagen.')), type, q)) }
}
/** Se prueba en un lienzo aparte: pedir WebGL en el definitivo impediría usar Canvas 2D después. */
export const hasWebGL2 = () => { try { const g = document.createElement('canvas').getContext('webgl2'); const ok = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok } catch { return false } }
