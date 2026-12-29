// Auditoría de accesibilidad (axe) de cada pantalla y ventana, en ambos temas. Uso: PORT=5175 node tests/a11y.mjs
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8'); let bad = 0
for (const tema of ['oscuro', 'claro']) {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' }); await p.route(/accounts\.google|jsdelivr|storage\.google/, r => r.abort()); await p.addInitScript(t => localStorage.setItem('vestier_tema', t), tema); await p.goto(`http://127.0.0.1:${process.env.PORT || 5173}/vestier/`); await p.waitForTimeout(2200); await p.evaluate(axe)
  const scan = async n => { const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] }).then(r => r.violations.map(v => `${v.impact} ${v.id} x${v.nodes.length}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '').slice(0, 110)).join(' | ')}`))); console.log(`${tema} · ${n}: ${r.length ? '' : 'sin problemas'}`); r.forEach(x => { bad++; console.log('   ', x) }) }
  await p.getByRole('button', { name: 'Tono Monk 5' }).count(); await scan('Probador'); await p.locator('.rk-bar .btn', { hasText: 'Ficha' }).click(); await p.waitForTimeout(500); await scan('Ficha'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.locator('.tools button').first().click(); await p.waitForTimeout(400); await scan('Mi foto'); await p.keyboard.press('Escape')
  for (const l of ['Armario', 'Combinar', 'Mi color', 'Ajustes']) { await p.getByRole('navigation').getByRole('button', { name: l }).click(); await p.waitForTimeout(500); await scan(l) }
  await p.close()
}
await b.close(); console.log(bad ? bad + ' hallazgos' : 'Todo bien')
