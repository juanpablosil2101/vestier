import { useImperativeHandle, useRef, type Ref } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { calm } from './bits'
export interface CurtainApi { close: () => Promise<void>; open: () => Promise<void> }
const N = 9
/** Telón del vestier: cada pliegue se recoge con retraso, como tela pesada. */
export function Curtain({ ref }: { ref: Ref<CurtainApi> }) {
  const box = useRef<HTMLDivElement>(null)
  const { contextSafe } = useGSAP(() => {
    if (calm()) { gsap.set(box.current, { autoAlpha: 0 }); return }
    gsap.delayedCall(.35, () => run(true))
  }, { scope: box })
  const run = contextSafe((open: boolean) => new Promise<void>(ok => {
    const el = box.current; if (!el) return ok()
    if (calm()) { gsap.set(el, { autoAlpha: open ? 0 : 1 }); el.querySelectorAll<HTMLElement>('i').forEach(i => gsap.set(i, { xPercent: 0, x: 0, scaleX: 1 })); return ok() }
    const L = gsap.utils.toArray<HTMLElement>('.cl i', el), R = gsap.utils.toArray<HTMLElement>('.cr i', el).reverse(), w = el.clientWidth / 2 / N
    const tl = gsap.timeline({ onComplete: ok, defaults: { duration: open ? 1.05 : .62, ease: open ? 'power3.inOut' : 'power3.out' } })
    tl.set(el, { autoAlpha: 1 })
    if (open) { tl.to(L, { x: i => -(i + 1) * w * 1.02 - i * 2, scaleX: .45, skewX: 1.5, stagger: { each: .025, from: 'end' } }, 0).to(R, { x: i => (i + 1) * w * 1.02 + i * 2, scaleX: .45, skewX: -1.5, stagger: { each: .025, from: 'end' } }, 0).set(el, { autoAlpha: 0 }) }
    else tl.to([...L, ...R], { x: 0, scaleX: 1.04, skewX: 0, stagger: .008 }, 0)
  }))
  useImperativeHandle(ref, () => ({ open: () => run(true), close: () => run(false) }), [run])
  const half = (c: string) => <div className={c}>{Array.from({ length: N }, (_, i) => <i key={i} />)}</div>
  return <div className="curtain" ref={box} aria-hidden="true">{half('cl')}{half('cr')}</div>
}
