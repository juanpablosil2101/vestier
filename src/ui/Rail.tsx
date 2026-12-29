import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import type { Item } from '../lib/types'
import { Pic, calm } from './bits'
import { HANG, Hook } from './Rack'
import { fly } from '../lib/motion'
/** Prenda colgada: se balancea desde el gancho al tocarla. */
export function Hung({ item, on, onPick, onMore, open }: { item: Item; on?: boolean; open?: boolean; onPick: (from: HTMLElement) => void; onMore?: () => void }) {
  const r = useRef<HTMLButtonElement>(null)
  const { contextSafe } = useGSAP({ scope: r })
  const swing = contextSafe((k: number) => { if (calm()) return; gsap.killTweensOf(r.current!.firstChild); gsap.fromTo(r.current!.firstChild, { rotation: k }, { rotation: 0, duration: 1.5, ease: 'elastic.out(1.1,.28)' }) })
  const hang = HANG.has(item.cat)
  return <div className={'hung' + (on ? ' on' : '') + (hang ? '' : ' shelf')}>
    <button ref={r} onClick={e => { swing(on ? -5 : 9); if (!on && !open) fly(e.currentTarget); onPick(e.currentTarget) }} onPointerEnter={e => e.pointerType === 'mouse' && swing(4)} aria-pressed={open ? undefined : on} title={item.name}>
      <span className="sw">{hang && <Hook />}<Pic x={item} alt="" /></span>
      <span className="nm">{item.name}</span>
    </button>
    {!item.owned && <span className="want">Por comprar</span>}
    {onMore && <button className="more" onClick={onMore} aria-label={'Editar ' + item.name}>Editar</button>}
  </div>
}
export function Rail({ items, worn, onPick, onMore, wrap, open }: { items: Item[]; worn: string[]; open?: boolean; onPick: (i: Item, from: HTMLElement) => void; onMore?: (i: Item) => void; wrap?: boolean }) {
  return <div className={'rail' + (wrap ? ' wrap' : '')}>{items.map(i => <Hung key={i.id} item={i} on={worn.includes(i.id)} open={open} onPick={f => onPick(i, f)} onMore={onMore && !i.demo ? () => onMore(i) : undefined} />)}</div>
}
