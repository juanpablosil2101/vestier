import { createStore, del, entries, get, getMany, set, setMany, clear, type UseStore } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import type { Adj, Item, Look, Photo, Profile } from './types'
import { DEMO_ITEMS, DEMO_PHOTOS } from './demo'
/**
 * Estado local (IndexedDB) separado por cuenta: el armario de cada persona vive en su propio espacio
 * aunque compartan dispositivo. Drive es la copia maestra cuando está conectado.
 */
export interface Tomb { id: string; driveId?: string }
/** Prendas que desaparecieron de Drive en bloque: se pregunta antes de borrar aquí. */
export interface Gone { kind: 'items' | 'photos' | 'looks'; ids: string[] }
export interface State {
  ready: boolean; account: string; items: Item[]; photos: Photo[]; looks: Look[]; profile: Profile; tombs: Tomb[]
  adj: Record<string, Adj>; photoId: string; worn: string[]; hideDemo: boolean; demoPhoto?: boolean
  drive: 'off' | 'on' | 'sync' | 'error'; driveMsg?: string; gone?: Gone[]; view: View
}
export type View = 'probador' | 'armario' | 'combinar' | 'color' | 'ajustes'
const P0: Profile = { avoid: [], updatedAt: 0 }
const blank = (account: string): State => ({ ready: false, account, items: [], photos: [], looks: [], profile: P0, tombs: [], adj: {}, photoId: 'demo-a', worn: ['demo-camiseta-blanca', 'demo-sobrecamisa-oliva', 'demo-jean-indigo', 'demo-tenis-blancos'], hideDemo: false, drive: 'off', view: 'probador' })
let S = blank('local'), db: UseStore = createStore('vestier-local', 'kv')
const L = new Set<() => void>()
const KEEP = ['items', 'photos', 'looks', 'profile', 'tombs', 'adj', 'photoId', 'worn', 'hideDemo', 'demoPhoto'] as const
type Key = typeof KEEP[number]
/** Cada campo se guarda aparte y solo si cambió: dos pestañas abiertas no se pisan. */
let timer = 0; const pend = new Set<Key>(), ch = 'BroadcastChannel' in globalThis ? new BroadcastChannel('vestier') : null
let onFull = (_: unknown) => { }
export const onStorageError = (f: (e: unknown) => void) => { onFull = f }
export async function flush() { clearTimeout(timer); if (!pend.size) return; const d = db, s = S, k = [...pend]; pend.clear(); try { await setMany(k.map(x => ['s:' + x, s[x]] as [string, unknown]), d); ch?.postMessage({ acc: s.account, k }) } catch (e) { k.forEach(x => pend.add(x)); onFull(e) } }
const persist = () => { clearTimeout(timer); timer = window.setTimeout(flush, 60) }
if (typeof addEventListener === 'function') addEventListener('pagehide', () => { flush() })
if (ch) ch.onmessage = async e => { const { acc, k } = e.data as { acc: string; k: Key[] }; if (acc !== S.account) return; const v = await getMany(k.map(x => 's:' + x), db), n = Object.fromEntries(k.map((x, i) => [x, v[i]]).filter(([x, y]) => y !== undefined && !pend.has(x as Key))); if (acc === S.account) { S = { ...S, ...n }; L.forEach(f => f()) } }
export const getState = () => S
export function patch(p: Partial<State> | ((s: State) => Partial<State>)) { const o = S; S = { ...S, ...(typeof p === 'function' ? p(S) : p) }; let c = false; for (const k of KEEP) if (S[k] !== o[k]) { pend.add(k); c = true } if (c) persist(); L.forEach(f => f()) }
export const useStore = <T,>(f: (s: State) => T): T => useSyncExternalStore(c => { L.add(c); return () => L.delete(c) }, () => f(S))

const safe = (a: string) => a.toLowerCase().replace(/[^a-z0-9]+/g, '-')
export const handle = () => db
export async function openAccount(account: string) {
  await flush()
  db = createStore('vestier-' + safe(account), 'kv')
  const old = await get('state', db).catch(() => undefined) as Partial<State> | undefined, vals = await getMany(KEEP.map(k => 's:' + k), db).catch(() => [] as unknown[])
  const s = { ...old, ...Object.fromEntries(KEEP.map((k, i) => [k, vals[i]]).filter(x => x[1] !== undefined)) } as Partial<State>
  const v = S.view; S = { ...blank(account), ...s, account, ready: true, view: v }
  urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); L.forEach(f => f())
}
export const lastAccount = () => { try { return localStorage.getItem('vestier_account') || 'local' } catch { return 'local' } }
export const rememberAccount = (a: string) => { try { a === 'local' ? localStorage.removeItem('vestier_account') : localStorage.setItem('vestier_account', a) } catch { } }
/** Pasa lo creado sin conexión a la cuenta recién conectada. */
export async function adoptLocal(account: string) {
  const from = db, prev = S, all = prev.account === 'local' ? await entries(from) : []
  await openAccount(account)
  if (prev.account !== 'local') return
  const own = <T extends { demo?: boolean }>(a: T[]) => a.filter(x => !x.demo)
  if (!own(prev.items).length && !own(prev.photos).length && !prev.looks.length && !prev.profile.updatedAt) return
  for (const [k, v] of all) if (String(k).startsWith('b:') || k === 'vistas') await set(k, v, db)
  const mark = <T extends object>(a: T[]) => a.map(x => ({ ...x, dirty: true, driveId: undefined }))
  patch(s => ({ items: [...s.items, ...mark(prev.items)], photos: [...s.photos, ...mark(prev.photos)], looks: [...s.looks, ...mark(prev.looks)], profile: mergeProfile(s.profile, prev.profile), adj: { ...prev.adj, ...s.adj }, photoId: s.photos.length ? s.photoId : prev.photoId, worn: prev.worn }))
  await flush(); if (!pend.size) await clear(from) // solo se limpia cuando la copia nueva quedó escrita
}
/* ---- binarios ---- */
const urls = new Map<string, string>()
export const putBlob = async (id: string, b: Blob, d = db) => { await set('b:' + id, b, d); const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id) } }
export const getBlob = (id: string, d = db) => get<Blob>('b:' + id, d)
export const delBlob = (id: string) => del('b:' + id, db)
export async function urlOf(x: { id: string; url?: string }): Promise<string> {
  if (x.url) return x.url
  const h = urls.get(x.id); if (h) return h
  const b = await getBlob(x.id); if (!b) return ''
  const u = URL.createObjectURL(b); urls.set(x.id, u); return u
}
/* ---- vistas ---- */
export const allItems = (s: State) => s.hideDemo || s.items.length >= 6 ? s.items : [...s.items, ...DEMO_ITEMS]
export const allPhotos = (s: State) => [...s.photos, ...DEMO_PHOTOS]
export const findItem = (s: State, id: string) => s.items.find(i => i.id === id) ?? DEMO_ITEMS.find(i => i.id === id)
export const currentPhoto = (s: State) => allPhotos(s).find(p => p.id === s.photoId) ?? allPhotos(s)[0]
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
let onChange = () => { }
export const setSync = (f: () => void) => { onChange = f }
export const touch = () => onChange()
type Rec = { id: string; updatedAt: number; dirty?: boolean; driveId?: string }
const put = (k: 'items' | 'photos' | 'looks', r: Rec) => { patch(s => { const l = s[k] as Rec[], o = l.find(x => x.id === r.id), n = { ...o, ...r, driveId: o?.driveId ?? r.driveId, updatedAt: Date.now(), dirty: true }; return { [k]: o ? l.map(x => x.id === r.id ? n : x) : [n, ...l] } as Partial<State> }); flush(); try { navigator.storage?.persist?.() } catch { } touch() }
export const saveItem = (i: Item) => put('items', i)
export function savePhoto(p: Photo) { put('photos', p); patch({ photoId: p.id, demoPhoto: false }) }
export const saveLook = (l: Look) => put('looks', l)
/** El perfil se fusiona campo por campo: gana el cambio más reciente de cada uno. */
export function mergeProfile(a: Profile, b: Profile): Profile {
  const at = (p: Profile, k: string) => p.at?.[k] ?? (k in p ? p.updatedAt : 0), out: Record<string, unknown> = {}, t: Record<string, number> = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(a.at ?? {}), ...Object.keys(b.at ?? {})])) { if (k === 'at' || k === 'updatedAt') continue; const w = at(b, k) > at(a, k) ? b : a, v = (w as unknown as Record<string, unknown>)[k]; t[k] = at(w, k); if (v !== undefined) out[k] = v }
  return { avoid: [], ...out, at: t, updatedAt: Math.max(a.updatedAt, b.updatedAt) } as Profile
}
export function saveProfile(p: Partial<Profile>) {
  const o = S.profile as unknown as Record<string, unknown>, ch = Object.entries(p).filter(([k, v]) => JSON.stringify(o[k]) !== JSON.stringify(v)); if (!ch.length) return
  const now = Date.now(); patch(s => ({ profile: { ...s.profile, ...p, at: { ...s.profile.at, ...Object.fromEntries(ch.map(([k]) => [k, now])) }, updatedAt: now } })); touch()
}
export function remove(kind: 'items' | 'photos' | 'looks', id: string) {
  patch(s => { const x = (s[kind] as Rec[]).find(i => i.id === id); return { [kind]: (s[kind] as Rec[]).filter(i => i.id !== id), tombs: s.account === 'local' ? s.tombs : [...s.tombs, { id, driveId: x?.driveId }], worn: s.worn.filter(w => w !== id), photoId: kind === 'photos' && s.photoId === id ? 'demo-a' : s.photoId } as Partial<State> })
  flush(); delBlob(id); delBlob(id + ':mask'); delBlob(id + ':src'); if (kind !== 'looks') import('./vestir').then(v => v.forget(id)).catch(() => { }); touch()
}
/* ---- claves: solo en este dispositivo y separadas por persona, nunca en Drive ---- */
const ls = (k: string, v?: string | null) => { try { if (v === undefined) return localStorage.getItem(k) || ''; v ? localStorage.setItem(k, v) : localStorage.removeItem(k) } catch { } return '' }
export const secret = {
  get: (k: string) => ls('vestier_' + k + ':' + S.account), set: (k: string, v: string) => { ls('vestier_' + k + ':' + S.account, v || null) },
  /** Al conectar Drive, la clave puesta sin cuenta pasa a esa cuenta. */
  adopt: (k: string) => { for (const o of ['vestier_' + k, 'vestier_' + k + ':local']) { const v = ls(o); if (v && !secret.get(k)) secret.set(k, v); ls(o, null) } },
}
