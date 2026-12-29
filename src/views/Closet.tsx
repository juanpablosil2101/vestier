import { useDeferredValue, useMemo, useState } from 'react'
import { Camera } from 'lucide-react'
import { CATS, type Item } from '../lib/types'
import { allItems, patch, useStore } from '../lib/store'
import { toggle } from '../lib/wear'
import { worth } from '../lib/outfits'
import { Rail } from '../ui/Rail'
import { toast } from '../ui/bits'
export function Closet({ onAdd, onEdit }: { onAdd: () => void; onEdit: (i: Item) => void }) {
  const s = useStore(x => x), items = allItems(s), demo = items.some(i => i.demo), wants = s.items.filter(i => !i.owned), [q, setQ] = useState(''), dq = useDeferredValue(q), W = useMemo(() => wants.map(w => ({ w, r: worth(w, items, s.profile) })), [s.items, s.profile, s.hideDemo])
  const list = dq ? items.filter(i => (i.name + ' ' + i.colors.map(c => c.name)).toLowerCase().includes(dq.toLowerCase())) : items
  return <div className="page">
    <header className="ph-h"><div><h1>Tu armario</h1><p>{s.items.length ? `${s.items.length} ${s.items.length === 1 ? 'prenda' : 'prendas'} tuyas.` : 'Todavía no has subido ropa. Mientras tanto tienes prendas de muestra.'}</p></div>
      <div className="row"><input type="search" placeholder="Buscar por nombre o color" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar" /><button className="btn main" onClick={onAdd}><Camera size={18} />Agregar ropa</button></div></header>
    {demo && s.items.length > 0 && <p className="note">Las prendas de muestra se ocultan solas al llegar a 6 tuyas. <button className="link" onClick={() => patch({ hideDemo: true })}>Ocultarlas ya</button></p>}
    {s.hideDemo && !s.items.length && <p className="note"><button className="link" onClick={() => patch({ hideDemo: false })}>Mostrar las prendas de muestra</button></p>}
    {CATS.map(c => { const l = list.filter(i => i.cat === c.id); return l.length ? <section key={c.id} className="cat"><h2>{c.plural}</h2><Rail wrap items={l} worn={s.worn} onPick={i => { const on = s.worn.includes(i.id); toggle(i); toast(on ? 'Te la quitaste' : 'Puesta en el espejo') }} onMore={onEdit} /></section> : null })}
    {q && !list.length && <p>No hay prendas con «{q}».</p>}
    {wants.length > 0 && <section className="cat"><h2>¿Vale la pena comprarlas?</h2><ul className="worth">{W.map(({ w, r }) => <li key={w.id}><b>{w.name}</b><span>{r.good ? `Abre ${r.good} combinaciones buenas con lo que tienes.` : 'Casi no combina con lo que tienes.'}{r.twin ? ` Se parece mucho a «${r.twin.name}», que ya es tuya.` : ''}</span></li>)}</ul></section>}
  </div>
}
