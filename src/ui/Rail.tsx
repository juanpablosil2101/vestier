import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import type { Item } from '../lib/types'
import { Pic, calm } from './bits'
const HANG = new Set(['top', 'capa', 'pantalon', 'falda', 'vestido', 'bufanda'])
/** Prenda colgada: se balancea desde el gancho al tocarla. */
export function Hung({ item, on, onPick, onMore }: { item: Item; on?: boolean; onPick: () => void; onMore?: () => void }) {
  const r = useRef<HTMLButtonElement>(null)
  const { contextSafe } = useGSAP({ scope: r })
  const swing = contextSafe((k: number) => { if (calm()) return; gsap.killTweensOf(r.current!.firstChild); gsap.fromTo(r.current!.firstChild, { rotation: k }, { rotation: 0, duration: 1.5, ease: 'elastic.out(1.1,.28)' }) })
  const hang = HANG.has(item.cat)
  return <div className={'hung' + (on ? ' on' : '') + (hang ? '' : ' shelf')}>
    <button ref={r} onClick={() => { swing(on ? -5 : 9); onPick() }} onPointerEnter={e => e.pointerType === 'mouse' && swing(4)} aria-pressed={on} title={item.name}>
      <span className="sw">{hang && <svg viewBox="0 0 60 26" aria-hidden="true"><path d="M30 14V9a4.5 4.5 0 1 0-4.5-4.5M30 14 5 25h50Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>}<Pic x={item} alt="" /></span>
      <span className="nm">{item.name}</span>
    </button>
    {!item.owned && <span className="want">Por comprar</span>}
    {onMore && <button className="more" onClick={onMore} aria-label={'Editar ' + item.name}>Editar</button>}
  </div>
}
export function Rail({ items, worn, onPick, onMore, wrap }: { items: Item[]; worn: string[]; onPick: (i: Item) => void; onMore?: (i: Item) => void; wrap?: boolean }) {
  return <div className={'rail' + (wrap ? ' wrap' : '')}>{items.map(i => <Hung key={i.id} item={i} on={worn.includes(i.id)} onPick={() => onPick(i)} onMore={onMore && !i.demo ? () => onMore(i) : undefined} />)}</div>
}
