import { useDeferredValue, useMemo, useState } from 'react'
import { Camera } from 'lucide-react'
import { CATS, type Item } from '../lib/types'
import { allItems, patch, useStore } from '../lib/store'
import { possible, worth } from '../lib/outfits'
import { Rail } from '../ui/Rail'
import { Orbit } from '../ui/Orbit'
import type { Open } from '../ui/Detail'
export function Closet({ onAdd, onEdit, onOpen }: { onAdd: () => void; onEdit: (i: Item) => void; onOpen: (o: Open) => void }) {
  const s = useStore(x => x), items = allItems(s), demo = items.some(i => i.demo), wants = s.items.filter(i => !i.owned), [q, setQ] = useState(''), dq = useDeferredValue(q), W = useMemo(() => wants.map(w => ({ w, r: worth(w, items, s.profile) })), [s.items, s.profile, s.hideDemo])
  const n = possible(items)
  const list = dq ? items.filter(i => (i.name + ' ' + i.colors.map(c => c.name)).toLowerCase().includes(dq.toLowerCase())) : items
  return <div className="page">
    <header className="hero stagey"><div><h1>Tu armario</h1><div className="big"><b>{n || items.length}</b><span>{n ? 'combinaciones' : items.length === 1 ? 'prenda' : 'prendas'}<br />{n ? `posibles con ${items.length} prendas` : 'en tu armario'}</span></div><p>{s.items.length ? `${s.items.length} ${s.items.length === 1 ? 'prenda tuya' : 'prendas tuyas'}${demo ? `, ${items.length - s.items.length} de muestra` : ''}.` : 'Todavía no has subido ropa. Mientras tanto tienes prendas de muestra.'}</p></div>
      {items.length > 3 && <Orbit items={mix(items)} onOpen={(i, from) => onOpen({ id: i.id, list: mix(items), from })} />}
      <div className="row"><input type="search" placeholder="Buscar por nombre o color" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar" /><button className="btn main" onClick={onAdd}><Camera size={18} />Agregar ropa</button></div></header>
    {demo && s.items.length > 0 && <p className="note glass">Las prendas de muestra se ocultan solas al llegar a 6 tuyas. <button className="link" onClick={() => patch({ hideDemo: true })}>Ocultarlas ya</button></p>}
    {s.hideDemo && !s.items.length && <p className="note glass"><button className="link" onClick={() => patch({ hideDemo: false })}>Mostrar las prendas de muestra</button></p>}
    <div className="shelves">{CATS.map(c => { const l = list.filter(i => i.cat === c.id); return l.length ? <section key={c.id} className="cat block glass" style={{ flex: `${l.length} 1 ${l.length * 136 + 36}px` }}><h2>{c.plural}</h2><Rail wrap items={l} worn={s.worn} open onPick={(i, from) => onOpen({ id: i.id, list: l, from })} onMore={onEdit} /></section> : null })}</div>
    {q && !list.length && <p className="note glass">No hay prendas con «{q}».</p>}
    {wants.length > 0 && <section className="cat block glass"><h2>¿Vale la pena comprarlas?</h2><ul className="worth">{W.map(({ w, r }) => <li key={w.id}><b>{w.name}</b><span>{r.good ? `Abre ${r.good} combinaciones buenas con lo que tienes.` : 'Casi no combina con lo que tienes.'}{r.twin ? ` Se parece mucho a «${r.twin.name}», que ya es tuya.` : ''}</span></li>)}</ul></section>}
  </div>
}
/** Hasta nueve prendas alternando categorías; primero las propias. */
function mix(items: Item[]) { const g = CATS.map(c => items.filter(i => i.cat === c.id).sort((a, b) => +!!a.demo - +!!b.demo)), o: Item[] = []; for (let k = 0; o.length < 9 && k < 9; k++) for (const l of g) if (l[k] && o.length < 9) o.push(l[k]); return o }
