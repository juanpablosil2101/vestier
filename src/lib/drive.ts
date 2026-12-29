import { DRIVE_SCOPE, GOOGLE_CLIENT_ID, GOOGLE_PROJECT_NUMBER } from './config'
import { adoptLocal, delBlob, getBlob, getState, lastAccount, patch, putBlob, rememberAccount, setSync } from './store'
import type { Item, Look, Photo, Profile } from './types'
/**
 * Google Drive como único almacenamiento. Permiso drive.file: la app solo ve lo que ella crea
 * (carpeta «Vestier») o lo que la persona elige con el selector. Cada archivo lleva su ficha en `description`.
 */
let token = '', exp = 0
const TK = 'vestier_tk'
try { const t = JSON.parse(sessionStorage.getItem(TK) || 'null'); if (t && t.exp > Date.now()) { token = t.token; exp = t.exp } } catch { }
const setToken = (t: string, sec: number) => { token = t; exp = Date.now() + (sec - 90) * 1000; try { sessionStorage.setItem(TK, JSON.stringify({ token, exp })) } catch { } }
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
async function api(url: string, init: RequestInit = {}): Promise<Response> {
  if (!hasToken()) throw new Error('reconectar')
  for (let n = 0; ; n++) {
    const r = await fetch(url.startsWith('http') ? url : 'https://www.googleapis.com/drive/v3/' + url, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + token } })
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
type Rec = { id: string; name: string; updatedAt: number; dirty?: boolean; driveId?: string }
const clean = (x: Rec) => { const { dirty, driveId, ...r } = x; void dirty; void driveId; return r }
const ext = (b: Blob) => b.type.includes('png') ? '.png' : b.type.includes('webp') ? '.webp' : b.type.includes('json') ? '.json' : '.jpg'

let busy = false, again = false
export async function sync(): Promise<void> {
  if (!hasToken() || getState().account === 'local') return
  if (busy) { again = true; return }
  busy = true; patch({ drive: 'sync', driveMsg: undefined })
  const acc = getState().account
  try {
    const d = await folders()
    for (const t of [...getState().tombs]) { await api('files/' + t.driveId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"trashed":true}' }).catch(e => { if (/reconectar/.test(e.message)) throw e }); patch(s => ({ tombs: s.tombs.filter(x => x.id !== t.id) })) }
    for (const k of ['photos', 'items', 'looks'] as Kind[]) {
      const remote = await list(`'${d[k]}' in parents and trashed=false`)
      const parsed = remote.flatMap(f => { try { const v = JSON.parse(f.description || ''); return v.v ? [{ f, r: v.d as Rec }] : [] } catch { return [] } })
      const byId = new Map(parsed.map(p => [p.r.id, p]))
      // bajar lo nuevo o más reciente
      for (const { f, r } of parsed) {
        const loc = (getState()[k] as Rec[]).find(x => x.id === r.id)
        if (loc && loc.updatedAt >= r.updatedAt) { if (!loc.driveId) patch(s => ({ [k]: (s[k] as Rec[]).map(x => x.id === r.id ? { ...x, driveId: f.id } : x) })); continue }
        if (f.mimeType.startsWith('image/')) await putBlob(r.id, await download(f.id))
        const n = { ...r, driveId: f.id }
        patch(s => ({ [k]: loc ? (s[k] as Rec[]).map(x => x.id === r.id ? n : x) : [...(s[k] as Rec[]), n].sort((a, b) => b.updatedAt - a.updatedAt) }))
      }
      // lo que se borró en otro dispositivo
      patch(s => ({ [k]: (s[k] as Rec[]).filter(x => { const gone = x.driveId && !byId.has(x.id) && !x.dirty; if (gone) delBlob(x.id); return !gone }) }))
      // subir lo pendiente
      for (const x of (getState()[k] as Rec[]).filter(x => x.dirty || !x.driveId)) {
        const blob = await getBlob(x.id), rid = byId.get(x.id)?.f.id ?? undefined
        const meta: Record<string, unknown> = { name: x.name.replace(/[/\\]/g, '-') + (blob ? ext(blob) : '.json'), description: JSON.stringify({ v: 1, d: clean(x) }) }
        if (!rid) meta.parents = [d[k]]
        const id = await upload(meta, rid && !(x as { newBlob?: boolean }).newBlob ? null : blob ?? new Blob([JSON.stringify(clean(x))], { type: 'application/json' }), rid)
        patch(s => ({ [k]: (s[k] as Rec[]).map(y => y.id === x.id ? { ...y, driveId: id, dirty: y.updatedAt !== x.updatedAt, newBlob: undefined } : y) }))
      }
    }
    // en un dispositivo nuevo, el espejo abre con la foto propia más reciente
    patch(s => s.photoId.startsWith('demo-') && s.photos.length && !s.demoPhoto ? { photoId: s.photos[0].id } : {})
    const pf = (await list(`'${d.root}' in parents and name='perfil.json' and trashed=false`))[0], me = getState().profile
    const rp = pf ? JSON.parse(await (await download(pf.id)).text()) as Profile : null
    if (rp && rp.updatedAt > me.updatedAt) patch({ profile: rp })
    else if (me.updatedAt && me.updatedAt !== rp?.updatedAt) await upload({ name: 'perfil.json', ...(pf ? {} : { parents: [d.root] }) }, new Blob([JSON.stringify(me)], { type: 'application/json' }), pf?.id)
    if (getState().account === acc) patch({ drive: 'on' })
  } catch (e) {
    const m = (e as Error).message
    patch(m === 'reconectar' ? { drive: 'off', driveMsg: 'La sesión de Google venció. Vuelve a conectar para sincronizar.' } : { drive: 'error', driveMsg: m })
  } finally { busy = false; if (again) { again = false; sync() } }
}
export async function connect(already = false) {
  if (!already) await signIn()
  dirs = null
  const u = (await (await api('about?fields=user(emailAddress,displayName)')).json()).user as { emailAddress: string }
  if (getState().account !== u.emailAddress) await adoptLocal(u.emailAddress)
  rememberAccount(u.emailAddress); await sync()
}
export function disconnect() { token = ''; exp = 0; dirs = null; try { sessionStorage.removeItem(TK) } catch { } rememberAccount('local') }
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
  const docs = await new Promise<{ id: string; name: string; mimeType: string }[]>(ok => {
    const v = new P.DocsView(P.ViewId.DOCS_IMAGES).setIncludeFolders(true).setSelectFolderEnabled(false)
    new P.PickerBuilder().addView(v).enableFeature(P.Feature.MULTISELECT_ENABLED).setOAuthToken(token).setAppId(GOOGLE_PROJECT_NUMBER).setLocale('es').setOrigin(location.origin).setTitle('Elige fotos de tu ropa')
      .setCallback((d: any) => { if (d.action === P.Action.PICKED) ok(d.docs); else if (d.action === P.Action.CANCEL) ok([]) }).build().setVisible(true)
  })
  if (dlg?.isConnected) dlg.showModal()
  return Promise.all(docs.map(async d => { const b = await download(d.id); return new File([b], d.name, { type: d.mimeType }) }))
}
export type { Item, Photo, Look }
