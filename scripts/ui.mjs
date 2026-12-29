import { chromium } from 'playwright-core'
const base = process.argv[2] || 'http://127.0.0.1:5173/vestier/'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
for (const [n, w, h, mobile] of [['d', 1366, 768, false], ['m', 390, 844, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile }), p = await c.newPage()
  p.on('console', m => m.type() === 'error' && console.log(n, 'ERR', m.text().slice(0, 200))); p.on('pageerror', e => console.log(n, 'PAGEERR', e.message))
  await p.goto(base); await p.waitForTimeout(5500); await p.screenshot({ path: `/tmp/${n}1.png` })
  for (const [i, l] of ['Armario', 'Combinar', 'Mi color', 'Ajustes'].entries()) { await p.getByRole('navigation').getByRole('button', { name: l }).click(); await p.waitForTimeout(1500); if (l === 'Mi color') { await p.getByLabel('Tono Monk 6').click(); await p.waitForTimeout(700) } await p.screenshot({ path: `/tmp/${n}${i + 2}.png`, fullPage: true }); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) console.log(n, l, 'desborda', o) }
  await c.close()
}
await b.close()
