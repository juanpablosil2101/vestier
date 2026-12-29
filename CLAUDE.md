# Vestier: reglas del proyecto

App estática (Vite, React, TypeScript, GSAP, WebGL2). Publica en GitHub Pages con cada push a `main`. Sin servidor ni base de datos: el almacenamiento es el Drive de cada persona.

## Mapa
| Necesito | Archivo |
|---|---|
| Acomodar prendas al cuerpo | `src/lib/fit.ts` (silueta, puntos, malla) |
| Dibujar el espejo | `src/lib/gl.ts`, `src/ui/Stage.tsx` |
| Recortar el fondo | `src/lib/cutout.ts` |
| Selfie a cuerpo entero (JSON del rostro, montaje) | `src/lib/avatar.ts`, `src/lib/person.ts`, `src/ui/AddPhoto.tsx` |
| Perchero 3D, órbita, ficha y vuelo de la prenda | `src/ui/Rack.tsx`, `src/ui/Orbit.tsx`, `src/ui/Detail.tsx`, `src/lib/motion.ts` |
| Postura, máscara y tono de piel | `src/lib/vision.ts` |
| Colores y paletas | `src/lib/color.ts` |
| Combinaciones, semana y «¿la compro?» | `src/lib/outfits.ts` |
| Drive y sincronización | `src/lib/drive.ts` |
| Estado local por cuenta | `src/lib/store.ts` |
| Espejo real con IA (motor, instrucciones, rostro, memoria) | `src/lib/vestir.ts`, `src/ui/Real.tsx`, `src/ui/Realistic.tsx` |
| Gemini | `src/lib/gemini.ts` |
| Identificadores, modelos y precios | `src/lib/config.ts` |
| Pantallas | `src/views/` |
| Tema, fondo y estilos | `src/lib/theme.ts`, `src/ui/Scene.tsx`, `src/style.css` |

## Reglas
1. Nada de fotos, correos, claves ni tokens en el repositorio. El identificador OAuth es público por diseño.
2. Permiso de Google: solo `drive.file`.
3. Ninguna imagen sale del dispositivo sin acción y consentimiento explícitos.
4. No inventar prendas: las sugerencias usan solo el armario.
5. No crear funciones para sexualizar, desnudar o suplantar personas, ni para menores.
6. Antes de publicar: `npm test`, `node tests/e2e.mjs`, `node tests/sync.mjs`, `node tests/a11y.mjs`, `npm run build` y revisar capturas en escritorio y celular.
7. Los modelos de Google e imagen cambian de nombre: se actualizan en `config.ts` tras consultar la documentación.

Agentes en `.claude/agents/`, skills de GSAP en `.claude/skills/`. Decisiones en `docs/DECISIONES.md`, estado y pendientes en `docs/ESTADO.md`, prompt en `docs/PROMPT_MAESTRO.md`.
