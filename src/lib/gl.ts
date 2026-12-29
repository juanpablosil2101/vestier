import { NX, NY, type Body, type Part } from './fit'
/** Renderizador WebGL del espejo: foto, prendas como malla texturizada y máscaras del cuerpo encima. */
const VS = `#version 300 es
in vec2 aPos; in vec2 aUV; uniform vec2 uRes; uniform float uP; uniform vec4 uBox; uniform vec2 uOff; out vec2 vUV; out float vFold;
void main(){
  vUV=aUV;
  // la tela cae: la parte de abajo llega más tarde que los hombros
  float lp=clamp(uP*1.55-aUV.y*.55,0.,1.);
  float e=1.-pow(1.-lp,3.);
  vec2 c=uBox.xy+uBox.zw*.5;
  vec2 from=vec2(c.x+(aPos.x-c.x)*.62, aPos.y-uBox.w*.34-uRes.y*.05);
  vec2 p=mix(from,aPos,e);
  float wv=(1.-e)*uP*4.*(1.-uP);
  p.x+=sin(aUV.y*8.-uP*9.)*uBox.z*.05*wv;
  p.y+=sin(aUV.x*9.+uP*7.)*uBox.w*.018*wv;
  vFold=sin(aUV.x*14.+aUV.y*5.-uP*8.)*wv;
  p+=uOff;
  gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);
}`
const FS = `#version 300 es
precision highp float; in vec2 vUV; in float vFold; out vec4 o;
uniform sampler2D uTex, uMask; uniform int uMode; uniform float uA, uL; uniform vec2 uHand[2]; uniform vec2 uRes; uniform float uR; uniform float uP; uniform vec4 uNeck; uniform float uNk;
void main(){
  if(uMode==0){ o=vec4(texture(uTex,vUV).rgb,1.); return; }
  if(uMode==1){ vec4 t=texture(uTex,vUV); o=vec4(t.rgb*(uL+vFold*.13),t.a)*uA*smoothstep(0.,.18,uP); return; }      // prenda (alfa premultiplicado)
  if(uMode==2){ float a=textureLod(uTex,vUV,3.5).a; o=vec4(0.,0.,0.,a*.24*uA*uP); return; }                             // sombra de contacto
  vec3 m=texture(uMask,vUV).rgb; float a;                                                                               // cuerpo por encima de la ropa
  if(uMode==3){                                                                                                         // cabeza, pelo y cuello en U
    a=smoothstep(.35,.75,m.r);
    vec2 d=vUV*uRes-uNeck.xy; float x=d.x/uNeck.z; float lim=uNk*(1.-x*x*1.15);
    a=max(a*step(d.y,lim+uNeck.w),smoothstep(.35,.75,min(1.,m.g+m.r))*(1.-smoothstep(.92,1.,abs(x)))*(1.-smoothstep(lim-2.,lim+1.5,d.y))*step(-uNeck.w*3.,d.y));
  }
  else { vec2 p=vUV*uRes; float d=min(distance(p,uHand[0]),distance(p,uHand[1])); a=smoothstep(.35,.75,m.g)*(1.-smoothstep(uR*.8,uR,d)); }
  o=vec4(texture(uTex,vUV).rgb,1.)*a;
}`
export interface Layer { id: string; tex: WebGLTexture; parts: Part[]; p: number; a: number; order: number }
export class Mirror {
  gl: WebGL2RenderingContext; prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null> = {}
  vb: WebGLBuffer; ub: WebGLBuffer; ib: WebGLBuffer; W = 1; H = 1
  photo?: WebGLTexture; mask?: WebGLTexture; hasMask = false; hands: [number, number, number, number] = [0, 0, 0, 0]; handR = 0; neck: [number, number, number, number] = [0, 0, 1, 1]; neckDepth = 0; light = 1
  layers: Layer[] = []; headOver = true; private n = 0
  constructor(public cv: HTMLCanvasElement) {
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true })
    if (!gl) throw new Error('Este navegador no tiene WebGL2, necesario para el espejo.')
    this.gl = gl
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? 'shader'); return x }
    const p = this.prog = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS))
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aUV'); gl.linkProgram(p); gl.useProgram(p)
    for (const n of ['uRes', 'uP', 'uNeck', 'uNk', 'uBox', 'uOff', 'uTex', 'uMask', 'uMode', 'uA', 'uL', 'uHand', 'uR']) this.u[n] = gl.getUniformLocation(p, n)
    this.vb = gl.createBuffer()!; this.ub = gl.createBuffer()!; this.ib = gl.createBuffer()!
    const ix: number[] = []
    for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { const a = r * (NX + 1) + c, b = a + 1, d = a + NX + 1; ix.push(a, b, d, b, d + 1, d) }
    this.n = ix.length
    gl.enableVertexAttribArray(1)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform1i(this.u.uTex, 0); gl.uniform1i(this.u.uMask, 1)
  }
  size(w: number, h: number) { this.W = w; this.H = h; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h } }
  tex(src: TexImageSource, into?: WebGLTexture, mip = true) {
    const gl = this.gl, t = into ?? gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    if (mip) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  free(t?: WebGLTexture) { if (t) this.gl.deleteTexture(t) }
  private quad(): Part { const pos = new Float32Array((NX + 1) * (NY + 1) * 2), uv = pos.slice(); let i = 0; for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++) { uv[i] = c / NX; pos[i++] = c / NX * this.W; uv[i] = r / NY; pos[i++] = r / NY * this.H } return { pos, uv } }
  private draw(parts: Part[], tex: WebGLTexture, mode: number, p = 1, a = 1, off: [number, number] = [0, 0]) {
    const gl = this.gl, u = this.u
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const { pos } of parts) for (let i = 0; i < pos.length; i += 2) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]) }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.uniform4f(u.uBox, x0, y0, x1 - x0, y1 - y0); gl.uniform1f(u.uP, p); gl.uniform1f(u.uA, a); gl.uniform1f(u.uL, this.light); gl.uniform1i(u.uMode, mode); gl.uniform2f(u.uOff, off[0], off[1])
    for (const { pos, uv } of parts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ub); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0)
      gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0)
    }
  }
  render() {
    const gl = this.gl; gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(this.u.uRes, this.W, this.H)
    if (!this.photo) return
    const q = [this.quad()]; this.draw(q, this.photo, 0)
    if (this.mask) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.mask) }
    gl.uniform2fv(this.u.uHand, this.hands); gl.uniform1f(this.u.uR, this.handR); gl.uniform4fv(this.u.uNeck, this.neck); gl.uniform1f(this.u.uNk, this.neckDepth)
    const L = [...this.layers].sort((a, b) => a.order - b.order), over = this.mask && this.hasMask
    const put = (l: Layer) => { this.draw(l.parts, l.tex, 2, l.p, l.a, [this.W * .004, this.H * .006]); this.draw(l.parts, l.tex, 1, l.p, l.a) }
    L.filter(l => l.order < 9 || l.order === 12).forEach(put)
    if (over) { this.draw(q, this.photo, 4); if (this.headOver) this.draw(q, this.photo, 3) }
    L.filter(l => l.order >= 9 && l.order < 12).forEach(put)
  }
  /** Zonas del cuerpo que quedan por delante de la ropa. */
  bodyZones(b: Body) {
    this.hands = [...b.hand[0], ...b.hand[1]]; this.handR = b.sw * .3
    this.neck = [b.sc[0] - b.n[0] * b.sw * .24, b.sc[1] - b.n[1] * b.sw * .24, b.sw * .23, b.sw * .12]; this.neckDepth = b.sw * .13
  }
  blob(type = 'image/jpeg', q = .92) { this.render(); return new Promise<Blob>((ok, no) => this.cv.toBlob(b => b ? ok(b) : no(new Error('No se pudo exportar la imagen.')), type, q)) }
}
