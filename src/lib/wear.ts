import { findItem, getState, patch, type State } from './store'
import type { Cat, Item } from './types'
const CLASH: Partial<Record<Cat, Cat[]>> = { pantalon: ['falda', 'vestido'], falda: ['pantalon', 'vestido'], vestido: ['top', 'pantalon', 'falda'], top: ['vestido'] }
/** Ponerse una prenda libera el lugar que ocupa; tocarla otra vez la quita. */
export function toggle(i: Item) {
  patch(s => { if (s.worn.includes(i.id)) return { worn: s.worn.filter(w => w !== i.id) }; const out = new Set<Cat>([i.cat, ...(CLASH[i.cat] ?? [])]); return { worn: [...s.worn.filter(w => { const x = findItem(s, w); return x && !out.has(x.cat) }), i.id] } })
}
export const wearAll = (ids: string[]) => patch({ worn: ids.filter(i => findItem(getState(), i)) })
export const wornItems = (s: State) => s.worn.map(w => findItem(s, w)).filter((x): x is Item => !!x)
