import { gsap } from 'gsap'
import { calm } from '../ui/bits'
/** La prenda vuela desde donde la tocaste hasta el espejo, en arco. */
export function fly(from: HTMLElement | null) {
  const to = document.querySelector('.mirror') as HTMLElement | null, im = from?.querySelector('img') ?? (from instanceof HTMLImageElement ? from : null); if (!to || !im || calm()) return
  const a = im.getBoundingClientRect(), b = to.getBoundingClientRect(); if (!a.width || b.bottom < 0 || b.top > innerHeight) return
  const c = im.cloneNode() as HTMLImageElement; c.alt = ''; c.className = 'flying'; c.removeAttribute('style'); Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' }); document.body.append(c)
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height * .42 - a.top - a.height / 2, s = Math.min(1.1, b.width * .42 / a.width)
  gsap.timeline({ onComplete: () => c.remove() }).to(c, { x, duration: .62, ease: 'power2.inOut' }, 0).to(c, { y: y / 2 - 70, rotation: x < 0 ? -10 : 10, duration: .31, ease: 'power2.out' }, 0).to(c, { y, rotation: 0, duration: .31, ease: 'power2.in' }, .31).to(c, { scale: s, duration: .62, ease: 'power2.inOut' }, 0).to(c, { opacity: 0, duration: .16 }, .5)
}
