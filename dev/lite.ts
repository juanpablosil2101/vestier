import { litePose } from '../src/lib/lite'
import { loadImg, resize } from '../src/lib/img'
import { DEMO_PHOTOS } from '../src/lib/demo'
for (const p of DEMO_PHOTOS) { const c = resize(await loadImg(p.url!), 1500), t = performance.now(), r = await litePose(c); const e = [0,7,8,11,12,13,14,15,16,23,24,25,26,27,28,31,32].map(i => i + ':' + Math.round((r!.pts[i].x - p.pose.pts[i].x) * 616) + ',' + Math.round((r!.pts[i].y - p.pose.pts[i].y) * 832)); console.log('RES', p.id, Math.round(performance.now() - t) + 'ms', e.join(' ')); console.log('PTS', JSON.stringify(r!.pts.map(q => [+q.x.toFixed(4), +q.y.toFixed(4), q.v]))) }
document.title = 'listo'
