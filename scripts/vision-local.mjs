// Ayuda para pruebas: abre la app con los modelos servidos desde el disco (sin internet).
import { chromium } from 'playwright-core'
import { readFileSync, existsSync } from 'node:fs'
const MP = process.env.MP || '/home/claude/mp'
export async function openLocal({ port = 5175, query = '?cpu', ...o } = {}) {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const c = await b.newContext({ viewport: { width: 1366, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'], ...o }), H = { 'access-control-allow-origin': '*' }
  const file = (r, f, t = 'application/octet-stream') => existsSync(f) ? r.fulfill({ status: 200, headers: { ...H, 'content-type': t }, body: readFileSync(f) }) : r.abort()
  await c.route(/accounts\.google|storage\.googleapis|apis\.google|open-meteo/, r => r.abort())
  await c.route(/cdn\.jsdelivr\.net/, r => { const u = r.request().url(); if (/face_detection/.test(u)) return file(r, 'node_modules/@mediapipe/face_detection/' + u.split('/').pop()); if (/mediapipe\/pose/.test(u)) return file(r, MP + '/x-pose/package/' + u.split('/').pop()); if (/litertjs/.test(u)) return file(r, 'node_modules/@litertjs/core/wasm/' + u.split('/').pop(), /wasm$/.test(u) ? 'application/wasm' : 'text/javascript'); return r.abort() })
  const p = await c.newPage(); p.on('pageerror', e => console.log('ERROR', e.message)); await p.goto(`http://127.0.0.1:${port}/vestier/${query}`); return { b, c, p }
}
