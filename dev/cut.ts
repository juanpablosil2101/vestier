import { autoCut, guessCat } from '../src/lib/cutout'
import { loadImg, resize } from '../src/lib/img'
for (const n of ['jean-pared', 'sueter-madera']) { const t = performance.now(), c = await autoCut(resize(await loadImg('/vestier/qa/' + n + '.jpg'), 1400)); console.error(n, c.how, c.quality.toFixed(2), guessCat(c.cv), Math.round(performance.now() - t) + 'ms'); c.cv.style.height = '560px'; document.body.append(c.cv) }
document.title = 'listo'
