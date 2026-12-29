import { useSyncExternalStore } from 'react'
import { hasWebGL2 } from './cpu'
/** Tema claro u oscuro, y luz de fondo según la hora de cada persona. */
export type Theme = 'oscuro' | 'claro'
const K = 'vestier_tema', L = new Set<() => void>(), H = document.documentElement
let T: Theme = (() => { try { return localStorage.getItem(K) === 'claro' ? 'claro' : 'oscuro' } catch { return 'oscuro' } })()
export const hourOf = (h: number) => h >= 5 && h < 8 ? 'amanecer' : h >= 8 && h < 16 ? 'dia' : h >= 16 && h < 19 ? 'atardecer' : 'noche'
function paint() { H.dataset.tema = T; H.dataset.hora = hourOf(new Date().getHours()); document.querySelector('meta[name=theme-color]')?.setAttribute('content', T === 'claro' ? '#a9c0d8' : '#1c1226') }
export function startTheme() { if (!hasWebGL2()) H.dataset.lite = ''; paint(); setInterval(paint, 6e4) }
export function setTheme(t: Theme) { T = t; try { localStorage.setItem(K, t) } catch { } paint(); L.forEach(f => f()) }
export const useTheme = () => useSyncExternalStore(c => { L.add(c); return () => L.delete(c) }, () => T)
