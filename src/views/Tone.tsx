import { useRef, useState } from 'react'
import { Camera, Images, SunMedium } from 'lucide-react'
import { MONK, flatter, hexLab, itaGroup, palette, toneFromLab } from '../lib/color'
import { canvas, ctx, open } from '../lib/img'
import { allItems, saveProfile, useStore } from '../lib/store'
import type { Tone as T, Under } from '../lib/types'
import { toggle } from '../lib/wear'
import { Rail } from '../ui/Rail'
import { Chips, FileBtn, fail } from '../ui/bits'
const U: { id: Under; label: string }[] = [{ id: 'calido', label: 'Cálido' }, { id: 'neutro', label: 'Neutro' }, { id: 'frio', label: 'Frío' }]
export function Tone() {
  const s = useStore(x => x), t = s.profile.tone, [c, setC] = useState<HTMLCanvasElement | null>(null), [warn, setWarn] = useState<string[]>([]), [msg, setMsg] = useState(''), [wb, setWb] = useState(false), pv = useRef<HTMLCanvasElement>(null)
  const read = async (cv: HTMLCanvasElement, white?: [number, number, number]) => { setMsg('Leyendo la piel del rostro'); try { const r = await (await import('../lib/vision')).skinTone(cv, white); setWarn(r.warn); saveProfile({ tone: { ...r.tone, hex: r.tone.hex } }) } catch (e) { fail(e) } setMsg('') }
  const add = async ([f]: File[]) => { try { const cv = await open(f, 1000); setC(cv); requestAnimationFrame(() => { const p = pv.current; if (p) { p.width = cv.width; p.height = cv.height; ctx(p).drawImage(cv, 0, 0) } }); await read(cv) } catch (e) { fail(e) } }
  const manual = (p: Partial<T>) => t && saveProfile({ tone: { ...t, ...p, manual: true } })
  const pick = (i: number) => { const n = toneFromLab(hexLab(MONK[i])); saveProfile({ tone: { ...n, under: t?.under ?? 'neutro', contrast: t?.contrast ?? 'medio', hair: t?.hair, manual: true } }) }
  const P = t && palette(t), rank = t ? allItems(s).filter(i => ['top', 'capa', 'vestido'].includes(i.cat)).map(i => [flatter(i.colors[0].hex, t), i] as const).sort((a, b) => b[0] - a[0]) : []
  return <div className="page tone">
    <header className="hero"><div><h1>Tus colores</h1>{t && <div className="big"><b>{t.monk}</b><span>de 10 en la escala Monk<br />Subtono {U.find(u => u.id === t.under)!.label.toLowerCase()}</span></div>}<p>Una selfie basta para medir tu tono y elegir los colores que te iluminan. El análisis ocurre en tu dispositivo.</p></div></header>
    <div className="tone-g">
      <section className="block glass">
        <div className={'selfie' + (wb ? ' wb' : '')}>{c ? <canvas ref={pv} onClick={e => { if (!wb || !c) return; const b = pv.current!.getBoundingClientRect(), x = Math.round((e.clientX - b.left) / b.width * c.width), y = Math.round((e.clientY - b.top) / b.height * c.height), d = ctx(c).getImageData(Math.max(0, x - 4), Math.max(0, y - 4), 9, 9).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (const k of [0, 1, 2]) a[k] += d[i + k] / (d.length / 4); if (Math.min(...a) < 90) return fail(new Error('Ese punto es oscuro. Toca el papel blanco.')); setWb(false); read(c, a as [number, number, number]) }} /> : <p>Rostro de frente, sin gafas ni filtros, con luz de ventana.</p>}{msg && <div className="cut-msg">{msg}</div>}</div>
        <div className="row"><FileBtn className="btn main" capture="user" onFiles={add}><Camera size={18} />Tomar selfie</FileBtn><FileBtn onFiles={add}><Images size={18} />Elegir foto</FileBtn></div>
        {c && <button className="btn sm" aria-pressed={wb} onClick={() => setWb(!wb)}><SunMedium size={17} />{wb ? 'Toca el papel blanco en la foto' : 'Corregir la luz con papel blanco'}</button>}
        {warn.map(w => <p key={w} className="warn">{w}</p>)}
      </section>
      <section className="block glass">
        <h2>{t ? `Tono ${itaGroup(t.ita)}` : 'Elige el más parecido o usa la selfie'}</h2>
        <div className="monk" role="group" aria-label="Escala de tonos Monk">{MONK.map((h, i) => <button key={h} style={{ background: h, color: i < 5 ? '#17242e' : '#fff' }} aria-pressed={t?.monk === i + 1} aria-label={'Tono Monk ' + (i + 1)} onClick={() => pick(i)}><span>{i + 1}</span></button>)}</div>
        {t && <>
          <p className="hint">Ángulo ITA {t.ita.toFixed(0)}°{t.manual ? ', ajustado por ti' : ''}. Si no te representa, toca otro tono.</p>
          <div className="lab">Subtono</div><Chips label="Subtono" value={t.under} options={U} onPick={under => manual({ under })} />
          <p className="hint">Es una estimación. Para confirmarla: si tus venas se ven verdosas es cálido; azuladas, frío; mezcla, neutro.</p>
          <div className="lab">Contraste entre piel y pelo</div><Chips label="Contraste" value={t.contrast} options={[{ id: 'bajo', label: 'Bajo' }, { id: 'medio', label: 'Medio' }, { id: 'alto', label: 'Alto' }]} onPick={contrast => manual({ contrast })} />
          <button className="link" onClick={() => { saveProfile({ tone: undefined }); setC(null); setWarn([]) }}>Borrar mi análisis</button>
        </>}
      </section>
    </div>
    {P && <>
      <section className="cat block glass"><h2>Los que más te favorecen cerca del rostro</h2><div className="bolts">{P.best.map(([h, n]) => <div key={n} style={{ background: h, color: hexLab(h)[0] > 58 ? '#17242e' : '#fff' }}><span>{n}</span></div>)}</div>
        <p className="hint">Metales: {P.metal}. Con cuidado cerca del rostro: {P.care.map(x => x[1].toLowerCase()).join(', ')}; en pantalón o calzado no hay problema. Es una guía, no una regla.</p></section>
      {rank.length > 0 && <section className="cat block glass"><h2>De tu armario, en orden</h2><Rail wrap items={rank.map(r => r[1])} worn={s.worn} onPick={toggle} /></section>}
    </>}
    {!canvas && null}
  </div>
}
