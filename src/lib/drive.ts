import { DRIVE_SCOPE, GOOGLE_CLIENT_ID, GOOGLE_PROJECT_NUMBER } from './config'
import { adoptLocal, delBlob, getBlob, getState, handle, lastAccount, mergeProfile, openAccount, patch, putBlob, rememberAccount, secret, setSync, type Gone } from './store'
import type { Item, Look, Photo, Profile } from './types'
/**
 * Google Drive como único almacenamiento. Permiso drive.file: la app solo ve lo que ella crea
 * (carpeta «Vestier») o lo que la persona elige con el selector. Cada archivo lleva su ficha en `description`.
 */
let token = '', exp = 0
const TK = 'vestier_tk'
try { const t = JSON.parse(sessionStorage.getItem(TK) || 'null'); if (t && t.exp > Date.now()) { token = t.token; exp = t.exp; setTimeout(() => lapse()) } } catch { }
let lapseT = 0
const lapse = () => { clearTimeout(lapseT); lapseT = window.setTimeout(() => sync(), Math.max(0, exp - Date.now()) + 500) } // avisa apenas vence la sesión
const setToken = (t: string, sec: number) => { token = t; exp = Date.now() + (sec - 90) * 1000; try { sessionStorage.setItem(TK, JSON.stringify({ token, exp })) } catch { } lapse() }
export const hasToken = () => !!token && Date.now() < exp
const script = (src: string) => new Promise<void>((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error('No se pudo cargar el inicio de sesión de Google. Revisa la conexión o el bloqueador.')); document.head.append(s) })
export const preload = () => script('https://accounts.google.com/gsi/client').catch(() => { })

/** En la app instalada la ventana emergente falla; `?r` fuerza el mismo camino en cualquier navegador. */
const standalone = () => new URLSearchParams(location.search).has('r') || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** Vuelta de Google en modo redirección (app instalada en la pantalla de inicio). */
export function takeRedirect(): boolean {
  if (!location.hash.includes('access_token=')) return false
  const q = new URLSearchParams(location.hash.slice(1)); let st = ''; try { st = sessionStorage.getItem('vestier_st') || localStorage.getItem('vestier_st') || ''; localStorage.removeItem('vestier_st') } catch { }
  history.replaceState(null, '', location.pathname)
  if (!st || q.get('state') !== st) return false
  setToken(q.get('access_token')!, Number(q.get('expires_in') || 3500)); return true
}
export async function signIn(): Promise<void> {
  const acc = lastAccount(), hint = acc.includes('@') ? acc : undefined
  if (standalone()) {
    const st = crypto.randomUUID(); try { localStorage.setItem('vestier_st', st) } catch { }
    const q = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: location.origin + import.meta.env.BASE_URL, response_type: 'token', scope: DRIVE_SCOPE, state: st, include_granted_scopes: 'false', ...(hint ? { login_hint: hint } : { prompt: 'select_account' }) })
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q; return new Promise(() => { })
  }
  await script('https://accounts.google.com/gsi/client')
  await new Promise<void>((ok, no) => {
    google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: DRIVE_SCOPE, login_hint: hint, prompt: hint ? '' : 'select_account',
      callback: r => { if (r.error) return no(new Error(r.error_description || r.error)); if (!google.accounts.oauth2.hasGrantedAllScopes(r, DRIVE_SCOPE)) return no(new Error('Falta marcar el permiso de Google Drive en la ventana de Google.')); setToken(r.access_token, Number(r.expires_in)); ok() },
      error_callback: e => no(new Error(e.type === 'popup_closed' ? 'Cerraste la ventana de Google antes de terminar.' : e.type === 'popup_failed_to_open' ? 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e inténtalo otra vez.' : e.message)),
    }).requestAccessToken()
  })
}
let ctl = new AbortController()
async function api(url: string, init: RequestInit = {}): Promise<Response> {
  if (!hasToken()) throw new Error('reconectar')
  for (let n = 0; ; n++) {
    const r = await fetch(url.startsWith('http') ? url : 'https://www.googleapis.com/drive/v3/' + url, { ...init, signal: ctl.signal, headers: { ...init.headers, Authorization: 'Bearer ' + token } })
    if (r.ok) return r
    if (r.status === 401) { token = ''; try { sessionStorage.removeItem(TK) } catch { } throw new Error('reconectar') }
    if ((r.status === 429 || r.status >= 500) && n < 4) { await new Promise(k => setTimeout(k, 600 * 2 ** n)); continue }
    const e = await r.json().catch(() => null) as { error?: { message?: string } } | null
    throw new Error(e?.error?.message || 'Drive respondió ' + r.status)
  }
}
interface F { id: string; name: string; description?: string; mimeType: string }
const list = async (q: string) => { const out: F[] = []; let pt = ''; do { const r = await (await api('files?' + new URLSearchParams({ q, fields: 'nextPageToken,files(id,name,description,mimeType)', pageSize: '1000', spaces: 'drive', ...(pt && { pageToken: pt }) }))).json(); out.push(...r.files); pt = r.nextPageToken || '' } while (pt); return out }
const FOLDER = 'application/vnd.google-apps.folder'
const DIRS = { items: 'Ropa', photos: 'Fotos', looks: 'Looks' } as const
type Kind = keyof typeof DIRS
let dirs: Record<Kind | 'root', string> | null = null
async function folders() {
  if (dirs) return dirs
  const all = await list(`mimeType='${FOLDER}' and trashed=false and appProperties has { key='vestier' and value='1' }`)
  const need = async (name: string, parent?: string) => all.find(f => f.name === name)?.id ?? (await (await api('files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER, parents: parent ? [parent] : undefined, appProperties: { vestier: '1' } }) })).json()).id as string
  const root = await need('Vestier')
  return dirs = { root, items: await need('Ropa', root), photos: await need('Fotos', root), looks: await need('Looks', root) }
}
export const folderUrl = async () => 'https://drive.google.com/drive/folders/' + (await folders()).root
async function upload(meta: object, blob: Blob | null, id?: string): Promise<string> {
  if (!blob && id) { await api('files/' + id + '?fields=id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta) }); return id }
  const f = new FormData(); f.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' })); f.append('file', blob!)
  return (await (await api(`https://www.googleapis.com/upload/drive/v3/files${id ? '/' + id : ''}?uploadType=multipart&fields=id`, { method: id ? 'PATCH' : 'POST', body: f })).json()).id
}
export const download = async (id: string) => (await api(`files/${id}?alt=media`)).blob()
type Rec = { id: string; name: string; updatedAt: number; dirty?: boolean; driveId?: string; newBlob?: boolean }
const clean = (x: Rec) => { const { dirty, driveId, newBlob, ...r } = x; void dirty; void driveId; void newBlob; return r }
const ext = (b: Blob) => b.type.includes('png') ? '.png' : b.type.includes('webp') ? '.webp' : b.type.includes('json') ? '.json' : '.jpg'

let busy = false, again = false
const LAPSED = 'La sesión de Google venció. Vuelve a conectar para sincronizar; tus cambios siguen aquí.'
const gone404 = (e: unknown) => /not found|no se encontr/i.test((e as Error).message)
/** Sincroniza en ambos sentidos. Regla de oro: ante la duda, conservar. */
export async function sync(): Promise<void> {
  const acc = getState().account; if (acc === 'local') return
  if (!hasToken()) { patch({ drive: 'off', driveMsg: LAPSED }); return }
  if (busy) { again = true; return }
  busy = true; patch({ drive: 'sync', driveMsg: undefined }); const db = handle()
  const ok = () => { if (getState().account !== acc) throw new Error('cambio de cuenta') }          // nada de una persona cae en la cuenta de otra
  const on = async <T,>(p: Promise<T>) => { const r = await p; ok(); return r }
  const L = (k: Kind) => getState()[k] as Rec[], mod = (k: Kind, f: (l: Rec[]) => Rec[]) => { ok(); patch(s => ({ [k]: f(s[k] as Rec[]) })) }
  const dead = (id: string) => getState().tombs.some(t => t.id === id)
  let bad = 0; const each = async (f: () => Promise<void>) => { try { await f() } catch (e) { if (/reconectar|cambio de cuenta/.test((e as Error).message) || (e as Error).name === 'AbortError') throw e; console.warn('Vestier sync', e); bad++ } }
  try {
    const d = await on(folders()), kinds: Kind[] = ['photos', 'items', 'looks'], R = {} as Record<Kind, { f: F; r: Rec | null }[]>
    for (const k of kinds) R[k] = (await on(list(`'${d[k]}' in parents and trashed=false`))).map(f => { try { const v = JSON.parse(f.description || ''); return { f, r: v.v && v.d?.id ? v.d as Rec : null } } catch { return { f, r: null } } })
    const all = kinds.flatMap(k => R[k])
    for (const t of [...getState().tombs]) await each(async () => { // borrados pendientes: se resuelven por id y solo se olvidan si Drive confirma
      for (const id of new Set([t.driveId, ...all.filter(x => x.r?.id === t.id).map(x => x.f.id)].filter(Boolean) as string[])) await on(api('files/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"trashed":true}' }).catch(e => { if (!gone404(e)) throw e }))
      patch(s => ({ tombs: s.tombs.filter(x => x !== t) })); for (const k of kinds) R[k] = R[k].filter(x => x.r?.id !== t.id)
    })
    const ask: Gone[] = []
    for (const k of kinds) {
      const byId = new Map(R[k].filter(x => x.r).map(x => [x.r!.id, x.f]))
      for (const { f, r } of R[k]) if (r && !dead(r.id)) await each(async () => { // bajar lo nuevo o más reciente
        const loc = L(k).find(x => x.id === r.id)
        if (loc && loc.updatedAt >= r.updatedAt) { if (!loc.driveId) mod(k, l => l.map(x => x.id === r.id ? { ...x, driveId: f.id } : x)); return }
        const b = f.mimeType.startsWith('image/') ? await on(download(f.id)) : null, now = L(k).find(x => x.id === r.id)
        if (dead(r.id) || now?.updatedAt !== loc?.updatedAt) return                                     // cambió aquí mientras bajaba: gana lo local
        if (b) { await putBlob(r.id, b, db); ok(); if (k === 'photos') await delBlob(r.id + ':mask') } // la máscara se recalcula con la foto nueva
        const n = { ...r, driveId: f.id }; mod(k, l => l.some(x => x.id === r.id) ? l.map(x => x.id === r.id ? n : x) : [...l, n].sort((a, b) => b.updatedAt - a.updatedAt))
      })
      const lost: string[] = []
      for (const x of L(k).filter(x => x.driveId && !byId.has(x.id))) await each(async () => { // no está en la lista: confirmar antes de creerlo borrado
        if (R[k].some(q => q.f.id === x.driveId)) return mod(k, l => l.map(y => y.id === x.id ? { ...y, dirty: true } : y)) // está, pero su ficha se dañó: se reescribe
        const t = await on(api(`files/${x.driveId}?fields=trashed`).then(r => r.json() as Promise<{ trashed: boolean }>).catch(e => { if (gone404(e)) return { trashed: true }; throw e }))
        if (t.trashed) { if (x.dirty) mod(k, l => l.map(y => y.id === x.id ? { ...y, driveId: undefined } : y)); else lost.push(x.id) }
      })
      if (lost.length > 2 && lost.length > L(k).length * .3) ask.push({ kind: k, ids: lost })
      else if (lost.length) { mod(k, l => l.filter(x => !lost.includes(x.id))); lost.forEach(i => delBlob(i)) }
      const hold = new Set(ask.flatMap(g => g.ids))
      for (const x of L(k).filter(x => (x.dirty || !x.driveId) && !hold.has(x.id))) await each(async () => { // subir lo pendiente
        const blob = await getBlob(x.id, db), rid = byId.get(x.id)?.id ?? x.driveId; ok(); if (!blob && !rid && k !== 'looks') throw new Error('sin imagen local: ' + x.name)
        const meta: Record<string, unknown> = { name: x.name.replace(/[/\\]/g, '-') + (blob ? ext(blob) : '.json'), description: JSON.stringify({ v: 1, d: clean(x) }) }; if (!rid) meta.parents = [d[k]]
        const id = await on(upload(meta, rid && !x.newBlob ? null : blob ?? new Blob([JSON.stringify(clean(x))], { type: 'application/json' }), rid))
        if (!L(k).some(y => y.id === x.id)) { patch(s => ({ tombs: s.tombs.map(t => t.id === x.id ? { ...t, driveId: id } : t) })); again = true; return } // se borró mientras subía
        mod(k, l => l.map(y => y.id === x.id ? { ...y, driveId: id, dirty: y.updatedAt !== x.updatedAt, newBlob: y.updatedAt !== x.updatedAt ? y.newBlob : undefined } : y))
      })
    }
    patch(s => s.photoId.startsWith('demo-') && s.photos.length && !s.demoPhoto ? { photoId: s.photos[0].id } : {}) // dispositivo nuevo: abre con la foto propia
    await each(async () => {
      const pf = (await on(list(`'${d.root}' in parents and name='perfil.json' and trashed=false`)))[0]
      let rp: Profile | null = null; if (pf) try { rp = JSON.parse(await (await on(download(pf.id))).text()) } catch (e) { if (!(e instanceof SyntaxError)) throw e }
      const m = rp ? mergeProfile(getState().profile, rp) : getState().profile; if (rp) patch({ profile: m })
      if (m.updatedAt && (!rp || JSON.stringify(mergeProfile(rp, m)) !== JSON.stringify(mergeProfile(rp, rp)))) await on(upload({ name: 'perfil.json', ...(pf ? {} : { parents: [d.root] }) }, new Blob([JSON.stringify(m)], { type: 'application/json' }), pf?.id))
    })
    patch({ drive: bad ? 'error' : 'on', gone: ask.length ? ask : undefined, driveMsg: bad ? `${bad} ${bad === 1 ? 'archivo no se pudo' : 'archivos no se pudieron'} sincronizar. Lo demás está al día; se reintentará.` : undefined })
  } catch (e) {
    const m = (e as Error).message
    if (getState().account === acc) patch(m === 'reconectar' ? { drive: 'off', driveMsg: LAPSED } : { drive: 'error', driveMsg: /fetch|network/i.test(m) ? 'Sin conexión. Se sincronizará cuando vuelva internet.' : m })
  } finally { busy = false; if (again) { again = false; sync() } }
}
/** Respuesta a una desaparición en bloque: volver a subir o borrar también aquí. */
export function resolveGone(keep: boolean) {
  const g = getState().gone ?? []; for (const { kind, ids } of g) { patch(s => ({ [kind]: keep ? (s[kind] as Rec[]).map(x => ids.includes(x.id) ? { ...x, driveId: undefined, dirty: true } : x) : (s[kind] as Rec[]).filter(x => !ids.includes(x.id)) })); if (!keep) ids.forEach(i => delBlob(i)) }
  patch({ gone: undefined }); dirs = null; sync()
}
export async function connect(already = false) {
  if (!already) await signIn()
  dirs = null
  const u = (await (await api('about?fields=user(emailAddress,displayName)')).json()).user as { emailAddress: string }, s = getState()
  if (s.account !== u.emailAddress) {
    let seen: string[] = []; try { seen = JSON.parse(localStorage.getItem('vestier_seen') || '[]') } catch { }
    const n = s.account === 'local' ? s.items.length + s.photos.length + s.looks.length : 0, other = seen.some(x => x !== u.emailAddress)
    // si otra persona ya usó este equipo, lo guardado sin cuenta no se adopta sin preguntar
    if (n && other && !confirm(`Hay ${n} elementos guardados en este dispositivo sin cuenta. ¿Son tuyos y quieres pasarlos a ${u.emailAddress}?`)) await openAccount(u.emailAddress); else await adoptLocal(u.emailAddress)
    try { localStorage.setItem('vestier_seen', JSON.stringify([...new Set([...seen, u.emailAddress])])) } catch { }
  }
  secret.adopt('gkey'); rememberAccount(u.emailAddress); await sync()
}
export function disconnect() { ctl.abort(); ctl = new AbortController(); token = ''; exp = 0; dirs = null; try { sessionStorage.removeItem(TK) } catch { } rememberAccount('local') }
let deb = 0
setSync(() => { clearTimeout(deb); deb = window.setTimeout(() => sync(), 1200) })

/* ---- selector de Drive: importar fotos que ya están allí ---- */
interface PickerNS { [k: string]: any }
export async function pickFromDrive(): Promise<File[]> {
  if (!hasToken()) await connect()
  await script('https://apis.google.com/js/api.js')
  const g = window as unknown as { gapi: { load(n: string, o: object): void }; google: { picker: PickerNS } }
  await new Promise<void>((ok, no) => g.gapi.load('picker', { callback: ok, onerror: () => no(new Error('No se pudo abrir el selector de Drive.')) }))
  const P = g.google.picker
  // la ventana modal vive en la capa superior y taparía el selector: se oculta mientras se elige
  const dlg = document.querySelector<HTMLDialogElement>('dialog[open]'); dlg?.close()
  let docs: { id: string; name: string; mimeType: string }[] = []
  try {
  docs = await new Promise<typeof docs>(ok => {
    const v = new P.DocsView(P.ViewId.DOCS_IMAGES).setIncludeFolders(true).setSelectFolderEnabled(false)
    new P.PickerBuilder().addView(v).enableFeature(P.Feature.MULTISELECT_ENABLED).setOAuthToken(token).setAppId(GOOGLE_PROJECT_NUMBER).setLocale('es').setOrigin(location.origin).setTitle('Elige fotos de tu ropa')
      .setCallback((d: any) => { if (d.action === P.Action.PICKED) ok(d.docs); else if (d.action === P.Action.CANCEL) ok([]) }).build().setVisible(true)
  })
  } finally { if (dlg?.isConnected) dlg.showModal() }
  return Promise.all(docs.map(async d => { const b = await download(d.id); return new File([b], d.name, { type: d.mimeType }) }))
}
export type { Item, Photo, Look }
