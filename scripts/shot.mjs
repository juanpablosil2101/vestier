import { chromium } from 'playwright-core'
const [,, url, out, w = 1280, h = 800, wait = 'listo'] = process.argv
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text())); p.on('pageerror', e => console.log('PAGEERR', e.message))
await p.goto(url); await p.waitForFunction(t => document.title === t, wait, { timeout: 60000 }).catch(e => console.log(e.message.split('\n')[0])); await p.screenshot({ path: out, fullPage: true }); await b.close()
