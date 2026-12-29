import { useState } from 'react'
import { ExternalLink, HardDrive, KeyRound, RefreshCw, Share2 } from 'lucide-react'
import { connect, disconnect, folderUrl, hasToken, sync } from '../lib/drive'
import { openAccount, saveProfile, secret, useStore } from '../lib/store'
import { borrowKey, hasKey, testKey } from '../lib/gemini'
import { setTheme, useTheme } from '../lib/theme'
import { Chips, fail, toast } from '../ui/bits'
export function Settings() {
  const theme = useTheme()
  const s = useStore(x => x), p = s.profile, [b, setB] = useState(false), [k, setK] = useState(''), [has, setHas] = useState(hasKey()), [kb, setKb] = useState(false), on = s.account !== 'local', pend = [...s.items, ...s.photos, ...s.looks].filter(x => x.dirty || !x.driveId).length
  const go = async () => { setB(true); try { await connect(); toast('Drive conectado') } catch (e) { fail(e) } setB(false) }
  const key = async (v: string) => { setKb(true); try { await testKey(v); secret.set('gkey', v); setHas(true); setK(''); toast('Clave conectada') } catch (e) { fail(e) } setKb(false) }
  return <div className="page">
    <header className="hero"><div><h1>Ajustes</h1></div></header>
    <div className="bento">
    <section className="set block glass"><h2><HardDrive size={22} />Google Drive</h2>
      <p>Tu ropa, fotos y looks se guardan en una carpeta «Vestier» de tu propio Drive. No hay servidor ni base de datos: la app solo puede ver los archivos que ella crea o los que tú eliges.</p>
      {on ? <><p className="note"><b>{s.account}</b>. {s.drive === 'sync' ? 'Sincronizando.' : s.drive === 'error' ? 'Error: ' + s.driveMsg : hasToken() ? (pend ? `${pend} cambios por subir.` : 'Todo está al día.') : s.driveMsg || 'La sesión venció; tus cosas siguen en este dispositivo.'}</p>
        <div className="row">{hasToken() ? <button className="btn" onClick={() => sync()} disabled={s.drive === 'sync'}><RefreshCw size={17} />Sincronizar ahora</button> : <button className="btn main" onClick={go} disabled={b}>Reconectar</button>}<button className="btn" disabled={!hasToken()} onClick={async () => { const w = window.open('', '_blank'); try { const u = await folderUrl(); w ? w.location.href = u : location.href = u } catch (e) { w?.close(); fail(e) } }}><ExternalLink size={17} />Abrir la carpeta</button><button className="btn" onClick={async () => { disconnect(); await openAccount('local'); toast('Cerraste sesión en este dispositivo') }}>Cambiar de persona</button></div></>
        : <button className="btn main" onClick={go} disabled={b}>{b ? 'Esperando a Google' : 'Conectar mi Google Drive'}</button>}
    </section>
    <section className="set block glass"><h2>Sobre ti</h2>
      <label className="fld">Estatura (cm)<input type="number" inputMode="numeric" min={120} max={220} key={p.heightCm} defaultValue={p.heightCm ?? ''} onBlur={e => { const v = +e.target.value; if (!e.target.value || (v >= 120 && v <= 220)) saveProfile({ heightCm: v || undefined }); else toast('Escribe la estatura en centímetros, por ejemplo 170', true) }} /></label>
      <div className="lab">Cómo te gusta el corte</div><Chips label="Corte" value={p.fit} options={[{ id: 'ajustado', label: 'Ajustado' }, { id: 'regular', label: 'Regular' }, { id: 'amplio', label: 'Amplio' }]} onPick={fit => saveProfile({ fit })} />
      <div className="lab">Metales</div><Chips label="Metales" value={p.metal} options={[{ id: 'dorado', label: 'Dorado' }, { id: 'plateado', label: 'Plateado' }, { id: 'ambos', label: 'Los dos' }]} onPick={metal => saveProfile({ metal })} />
      <label className="fld">Colores que no usarías<input key={p.avoid.join()} defaultValue={p.avoid.join(', ')} placeholder="Ej. naranja, fucsia" onBlur={e => saveProfile({ avoid: e.target.value.split(',').map(x => x.trim().toLowerCase()).filter(Boolean) })} /></label>
    </section>
    <section className="set block glass"><h2><KeyRound size={22} />Gemini, opcional</h2>
      <p>Con una clave, Gemini describe cada prenda al subirla y responde pedidos libres. Ese uso es gratuito dentro de su cupo; en el nivel gratuito Google puede usar lo que envías para mejorar sus productos.</p>
      {has ? <div className="row"><span className="note">Clave conectada solo en este dispositivo.</span><button className="btn sm" onClick={() => { secret.set('gkey', ''); setHas(false) }}>Quitar clave</button></div> : <>
        {borrowKey() && <button className="btn main" disabled={kb} onClick={() => key(borrowKey())}>Usar la clave de mi app de inglés</button>}
        <form className="ask" onSubmit={e => { e.preventDefault(); if (k.trim()) key(k.trim()) }}><input type="password" autoComplete="off" value={k} onChange={e => setK(e.target.value)} placeholder="Pega tu clave de Google AI Studio" aria-label="Clave de Gemini" /><button className="btn" disabled={kb}>{kb ? 'Probando' : 'Conectar'}</button></form>
        <a className="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Crear una clave gratis</a></>}
      <details><summary>Más cupo gratis para el espejo real</summary><p>Sin cuenta hay 2 minutos de cómputo al día; con una cuenta gratuita de Hugging Face, 5. Crea un token de lectura y pégalo aquí; queda solo en este dispositivo.</p><form className="ask" onSubmit={e => { e.preventDefault(); const i = e.currentTarget.elements[0] as HTMLInputElement, v = i.value.trim(); if (v && !v.startsWith('hf_')) return toast('El token empieza por hf_', true); secret.set('hf', v); i.value = ''; toast(v ? 'Token guardado' : 'Token quitado') }}><input type="password" autoComplete="off" placeholder={secret.get('hf') ? 'Token guardado; deja vacío para quitarlo' : 'hf_...'} aria-label="Token de Hugging Face" /><button className="btn">Guardar</button></form><a className="link" href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener">Crear token</a></details>
      <details><summary>Generar fotos reales con mi plan Google AI Pro</summary><p>El plan incluye US$10 de créditos al mes para la API. Se activan una vez en Google AI Studio, asociando una cuenta de facturación; una cuenta nueva puede pedir un depósito mínimo. Alcanzan para unas 250 fotos al mes. Sin activarlos puedes usar «Con mi app de Gemini», que no tiene costo extra.</p></details>
    </section>
    <section className="set block glass"><h2><Share2 size={22} />Compartir la app</h2><p>Envía el enlace a quien quieras. Cada persona entra con su Google y ve únicamente su propio armario, en su propio Drive.</p>
      <button className="btn" onClick={async () => { const d = { title: 'Vestier', text: 'Sube tu ropa, pruébatela en tu foto y arma combinaciones. Entra con tu Google y todo queda en tu Drive.', url: location.origin + import.meta.env.BASE_URL }; try { navigator.share ? await navigator.share(d) : (await navigator.clipboard.writeText(d.text + ' ' + d.url), toast('Enlace copiado')) } catch (e) { if ((e as Error).name !== 'AbortError') fail(e) } }}><Share2 size={17} />Compartir enlace</button>
      <div className="lab">Aspecto en este dispositivo</div><Chips label="Aspecto" value={theme} options={[{ id: 'oscuro', label: 'Oscuro' }, { id: 'claro', label: 'Claro' }]} onPick={setTheme} /></section>
    </div>
    <p className="hint foot"><a href={import.meta.env.BASE_URL + 'privacidad.html'}>Privacidad y condiciones</a>. Escala Monk Skin Tone de Ellis Monk y Google, CC BY 4.0.</p>
  </div>
}
