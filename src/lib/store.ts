import { createStore, del, entries, get, set, clear, type UseStore } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import type { Adj, Item, Look, Photo, Profile } from './types'
import { DEMO_ITEMS, DEMO_PHOTOS } from './demo'
/**
 * Estado local (IndexedDB) separado por cuenta: el armario de cada persona vive en su propio espacio
 * aunque compartan dispositivo. Drive es la copia maestra cuando está conectado.
 */
export interface Tomb { id: string; driveId: string }
export interface State {
  ready: boolean; account: string; items: Item[]; photos: Photo[]; looks: Look[]; profile: Profile; tombs: Tomb[]
  adj: Record<string, Adj>; photoId: string; worn: string[]; hideDemo: boolean; demoPhoto?: boolean
  drive: 'off' | 'on' | 'sync' | 'error'; driveMsg?: string; view: View
}
export type View = 'probador' | 'armario' | 'combinar' | 'color' | 'ajustes'
const P0: Profile = { avoid: [], updatedAt: 0 }
const blank = (account: string): State => ({ ready: false, account, items: [], photos: [], looks: [], profile: P0, tombs: [], adj: {}, photoId: 'demo-a', worn: ['demo-camiseta-blanca', 'demo-sobrecamisa-oliva', 'demo-jean-indigo', 'demo-tenis-blancos'], hideDemo: false, drive: 'off', view: 'probador' })
let S = blank('local'), db: UseStore = createStore('vestier-local', 'kv')
const L = new Set<() => void>()
const KEEP = ['items', 'photos', 'looks', 'profile', 'tombs', 'adj', 'photoId', 'worn', 'hideDemo', 'demoPhoto'] as const
let timer = 0
const persist = () => { clearTimeout(timer); const d = db, s = S; timer = window.setTimeout(() => { set('state', Object.fromEntries(KEEP.map(k => [k, s[k]])), d).catch(() => { }) }, 200) }
export const getState = () => S
export function patch(p: Partial<State> | ((s: State) => Partial<State>)) { S = { ...S, ...(typeof p === 'function' ? p(S) : p) }; persist(); L.forEach(f => f()) }
export const useStore = <T,>(f: (s: State) => T): T => useSyncExternalStore(c => { L.add(c); return () => L.delete(c) }, () => f(S))

const safe = (a: string) => a.toLowerCase().replace(/[^a-z0-9]+/g, '-')
export async function openAccount(account: string) {
  db = createStore('vestier-' + safe(account), 'kv')
  const s = await get('state', db).catch(() => undefined) as Partial<State> | undefined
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
  for (const [k, v] of all) if (String(k).startsWith('b:')) await set(k, v, db)
  const mark = <T extends object>(a: T[]) => a.map(x => ({ ...x, dirty: true, driveId: undefined }))
  patch(s => ({ items: [...s.items, ...mark(prev.items)], photos: [...s.photos, ...mark(prev.photos)], looks: [...s.looks, ...mark(prev.looks)], profile: s.profile.updatedAt >= prev.profile.updatedAt ? s.profile : prev.profile, adj: { ...prev.adj, ...s.adj }, photoId: s.photos.length ? s.photoId : prev.photoId, worn: prev.worn }))
  await clear(from)
}
/* ---- binarios ---- */
const urls = new Map<string, string>()
export const putBlob = async (id: string, b: Blob) => { await set('b:' + id, b, db); const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id) } }
export const getBlob = (id: string) => get<Blob>('b:' + id, db)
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
export function saveItem(i: Item) { const n = { ...i, updatedAt: Date.now(), dirty: true }; patch(s => ({ items: s.items.some(x => x.id === i.id) ? s.items.map(x => x.id === i.id ? n : x) : [n, ...s.items] })); touch() }
export function savePhoto(p: Photo) { const n = { ...p, updatedAt: Date.now(), dirty: true }; patch(s => ({ photos: s.photos.some(x => x.id === p.id) ? s.photos.map(x => x.id === p.id ? n : x) : [n, ...s.photos], photoId: p.id })); touch() }
export function saveLook(l: Look) { const n = { ...l, updatedAt: Date.now(), dirty: true }; patch(s => ({ looks: s.looks.some(x => x.id === l.id) ? s.looks.map(x => x.id === l.id ? n : x) : [n, ...s.looks] })); touch() }
export function saveProfile(p: Partial<Profile>) { patch(s => ({ profile: { ...s.profile, ...p, updatedAt: Date.now() } })); touch() }
export function remove(kind: 'items' | 'photos' | 'looks', id: string) {
  patch(s => {
    const x = (s[kind] as { id: string; driveId?: string }[]).find(i => i.id === id)
    return { [kind]: (s[kind] as { id: string }[]).filter(i => i.id !== id), tombs: x?.driveId ? [...s.tombs, { id, driveId: x.driveId }] : s.tombs, worn: s.worn.filter(w => w !== id), photoId: kind === 'photos' && s.photoId === id ? 'demo-a' : s.photoId } as Partial<State>
  })
  delBlob(id); delBlob(id + ':mask'); touch()
}
/* ---- claves: solo en este dispositivo, nunca en Drive ---- */
export const secret = { get: (k: string) => { try { return localStorage.getItem('vestier_' + k) || '' } catch { return '' } }, set: (k: string, v: string) => { try { v ? localStorage.setItem('vestier_' + k, v) : localStorage.removeItem('vestier_' + k) } catch { } } }
