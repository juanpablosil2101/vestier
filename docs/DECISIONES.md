# Decisiones

| Tema | Elegido | Descartado y por qué |
|---|---|---|
| Almacenamiento | Drive de cada persona con `drive.file` | Base de datos o repositorio: pedido expreso. Permiso total de Drive: exige verificación de Google |
| Alojamiento | GitHub Pages | Vercel: no aporta nada sin servidor |
| Prueba inmediata | Motor propio en WebGL | Modelos de difusión: lentos, con cupo o costo |
| Foto real | App de Gemini con el plan, Gemini API o FASHN gratis | IDM-VTON: licencia no comercial. Clave propia en el código: quedaría pública |
| Recorte | Relleno en Lab y BiRefNet lite (MIT) | @imgly/background-removal: AGPL. RMBG: no comercial |
| Combinaciones | Reglas explicables, sin IA obligatoria | Solo LLM: gasta cupo e inventa prendas |
| Diseño | Sistema translúcido de la app de New York | Identidad anterior (terciopelo y amarillo metro): se pidió unificar |
| 3D | Transformaciones CSS movidas por GSAP | Three.js: necesita WebGL y el Chrome del dueño no lo tiene activo |
| Selfie | Detector de rostro (229 KB) y montaje en el dispositivo; Gemini solo si la persona lo pide | Enviar la selfie a un servicio para poder verse |
| Animación | GSAP 3 (sin costo) | Three.js: el problema es 2D; sumaría peso |

## Gemini y el plan Google AI Pro (consultado el 28-dic-2026)
- Los modelos de imagen no tienen nivel gratuito en la API; cuestan cerca de US$0,034 por foto 1K.
- El plan incluye US$10 al mes de créditos de Google Cloud, que se activan a mano y requieren cuenta de facturación.
- La app de Gemini sí genera imágenes dentro del plan. Por eso existe «Con mi app de Gemini».

## Créditos
GSAP (licencia estándar sin costo), gsap-skills (MIT), MediaPipe (Apache-2.0), Transformers.js (Apache-2.0), BiRefNet (MIT), FASHN VTON 1.5 (Apache-2.0), escala Monk Skin Tone de Ellis Monk y Google (CC BY 4.0), Lucide (ISC), Inter (OFL). Prendas y modelos de muestra generados con Gemini.
