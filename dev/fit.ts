import { analyze, body, dress } from '../src/lib/fit'
import { Mirror } from '../src/lib/gl'
import { DEMO_ITEMS, DEMO_PHOTOS } from '../src/lib/demo'
import { LAYER } from '../src/lib/types'
const sets = [['camiseta-blanca','jean-indigo','tenis-blancos','gorra-azul'],['sueter-rayas','chino-beige','mocasines-cafe','gafas-negras','tote-cafe'],['camiseta-blanca','sobrecamisa-oliva','pantalon-ancho-negro','botines-negros'],['camisa-terracota','bermuda-gris','tenis-blancos'],['vestido-lencero-negro','chaqueta-jean','botines-negros'],['hoodie-negro','falda-plisada-vino','botines-negros','tote-cafe']]
const load = (u: string) => new Promise<HTMLImageElement>(r => { const i = new Image; i.onload = () => r(i); i.src = u })
for (const ph of DEMO_PHOTOS) for (const s of sets) {
  const cv = document.createElement('canvas'); cv.style.cssText = 'width:460px;margin:3px'; document.body.append(cv)
  const m = new Mirror(cv); m.size(616, 832); m.photo = m.tex(await load(ph.url!)); m.mask = m.tex(await load(ph.maskUrl!)); m.hasMask = true
  const b = body(ph.pose, 616, 832); m.bodyZones(b)
  for (const n of s) { const it = DEMO_ITEMS.find(i => i.id === 'demo-' + n)!; const im = await load(it.url!); const c = document.createElement('canvas'), k = 260 / Math.max(im.width, im.height); c.width = im.width * k; c.height = im.height * k; const g = c.getContext('2d')!; g.drawImage(im, 0, 0, c.width, c.height)
    const keys = analyze(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, it.cat)
    m.layers.push({ id: n, tex: m.tex(im), parts: dress(keys, b, it.cat), p: 1, a: 1, order: LAYER[it.cat] }) }
  m.render()
}
document.title = 'listo'
