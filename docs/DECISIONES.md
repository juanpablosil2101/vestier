# Decisiones

| Tema | Elegido | Descartado y por qué |
|---|---|---|
| Almacenamiento | Drive de cada persona con `drive.file` | Base de datos o repositorio: pedido expreso. Permiso total de Drive: exige verificación de Google |
| Alojamiento | GitHub Pages | Vercel: no aporta nada sin servidor |
| Prueba inmediata | Motor propio en WebGL | Modelos de difusión: lentos, con cupo o costo |
| Foto real | FLUX 3 Image Klein (espacio oficial de Black Forest Labs, token gratuito de cada persona), app de Gemini o Gemini API | FASHN: prenda por prenda, sin calzado ni accesorios. Kolors: no permite uso desde otras apps. IDM-VTON: no comercial. Espacios de terceros sin filtro de contenido fijo |
| Rostro en la foto real | Se recupera de la foto original, alineado por ojos y boca | Confiar en la IA: cambia los rasgos |
| Foto base | Cuerpo entero con ropa deportiva ceñida | Ropa interior: innecesaria, más sensible y el filtro puede rechazarla |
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
GSAP (licencia estándar sin costo), gsap-skills (MIT), MediaPipe (Apache-2.0), Transformers.js (Apache-2.0), BiRefNet (MIT), FLUX 3 Image Klein y FLUX.2 klein 4B (Black Forest Labs, vía Hugging Face), escala Monk Skin Tone de Ellis Monk y Google (CC BY 4.0), Lucide (ISC), Inter (OFL). Prendas y modelos de muestra generados con Gemini.

## Cupo de Hugging Face (consultado el 29-dic-2026)
- Sin cuenta, los espacios ZeroGPU rechazan los usos desde otras apps ("runs limit").
- Con cuenta gratuita hay 5 minutos de cómputo al día y un tope de usos; otros desarrolladores reportan entre 4 y 8.
