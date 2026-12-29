import { memo } from 'react'
/** Fondo a pantalla completa: percheros en capas con luces cálidas. Es estático para no gastar gráfica. */
const G: [string, number, number][] = [ // silueta sobre una caja de 100 de ancho, colgada en y=0; ancho y largo
  ['M50 6C46 10 38 12 30 14L8 34 20 58 28 50V112H72V50L80 58 92 34 70 14C62 12 54 10 50 6Z', 92, 112],
  ['M50 6C45 10 38 12 32 14L16 30 10 118 24 120 30 60 26 196H74L70 60 76 120 90 118 84 30 68 14C62 12 55 10 50 6Z', 88, 196],
  ['M34 10H66L70 60 80 176H56L50 70 44 176H20L30 60Z', 66, 176],
  ['M40 6 42 34C34 44 34 56 36 66L18 184H82L64 66C66 56 66 44 58 34L60 6 56 6 54 26H46L44 6Z', 72, 184],
  ['M50 6C44 10 36 12 28 16L6 96 20 102 30 62V130H70V62L80 102 94 96 72 16C64 12 56 10 50 6Z', 94, 130],
  ['M30 12H70L88 128C64 136 36 136 12 128Z', 80, 134],
]
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
function Rack({ y, k, seed, cls, from = -40, to = 1480 }: { y: number; k: number; seed: number; cls: string; from?: number; to?: number }) {
  const out = []; let x = from, i = 0
  while (x < to) { const r = rnd(seed + i), g = G[Math.floor(r * G.length)], s = k * (.92 + rnd(seed + i + 50) * .16); if (rnd(seed + i + 90) > .12) out.push(<g key={i} transform={`translate(${x.toFixed(0)} ${y}) scale(${s.toFixed(2)})`}><path d="M50 8V-4a5 5 0 1 0-5-5" className="hk" /><path d={g[0]} opacity={(.8 + rnd(seed + i + 20) * .2).toFixed(2)} /><path d={g[0]} className="edge" /></g>); x += g[1] * s * (.62 + rnd(seed + i + 7) * .2); i++ }
  return <g className={cls}>{out}<rect x="-20" y={y - 14 * k - 3} width="1500" height={5 * k} rx="2" className="bar" /></g>
}
const bulbs = Array.from({ length: 19 }, (_, i) => [i * 80 + 4, 268 + Math.sin(i * .9) * 5 + ((i % 4) - 1.5) ** 2 * -7])
export const Scene = memo(() => <div className="scene" aria-hidden="true">
  <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
    <defs><radialGradient id="glow"><stop offset="0" stopColor="var(--lamp)" stopOpacity=".6" /><stop offset="1" stopColor="var(--lamp)" stopOpacity="0" /></radialGradient></defs>
    <Rack y={384} k={.95} seed={3} cls="r1" />
    <path className="wire" d={'M' + bulbs.map(b => b.map(v => v.toFixed(0)).join(' ')).join(' L')} />
    {bulbs.map(([x, y], i) => <g key={i} opacity={rnd(i + 5) > .2 ? 1 : .45}><circle cx={x} cy={y + 9} r="26" fill="url(#glow)" /><circle cx={x} cy={y + 9} r="4.5" className="bulb" /></g>)}
    <Rack y={520} k={1.45} seed={41} cls="r2" />
    <Rack y={684} k={2.2} seed={77} cls="r3" />
  </svg></div>)
