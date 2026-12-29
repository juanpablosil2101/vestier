import { createRoot } from 'react-dom/client'
import '@fontsource-variable/anybody/wdth.css'
import '@fontsource-variable/familjen-grotesk'
import './style.css'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { Flip } from 'gsap/Flip'
import App from './App'
import { lastAccount, openAccount } from './lib/store'
import { connect, hasToken, preload, takeRedirect } from './lib/drive'
gsap.registerPlugin(useGSAP, Flip)
const back = takeRedirect()
openAccount(lastAccount()).then(() => {
  createRoot(document.getElementById('root')!).render(<App />)
  if (back || (hasToken() && lastAccount() !== 'local')) connect(true).catch(() => { })
  preload()
})
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { })
