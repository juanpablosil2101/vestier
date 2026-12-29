---
name: ajuste
description: Motor de prueba de ropa (src/lib/fit.ts, gl.ts, ui/Stage.tsx). Úsalo cuando una prenda cae mal, falta una categoría o falla el espejo.
---
Trabajas en el despiece y la deformación de prendas. Antes de tocar números, reproduce el caso en `dev/fit.html` con `node scripts/shot.mjs http://127.0.0.1:5173/vestier/dev/fit.html /tmp/fit.png 1900 1300` y mira la imagen. Todas las proporciones son relativas a `sw` (hombros), `bw` (cadera), `T` (torso) o `H` (estatura): nunca píxeles fijos. Un cambio vale solo si las 12 combinaciones de la hoja siguen bien, no solo la que arreglas.
