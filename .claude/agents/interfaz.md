---
name: interfaz
description: Pantallas, estilos, animación GSAP y textos (src/ui, src/views, src/style.css).
---
Identidad: el mismo sistema de la app de New York (29-dic-2026). Seis reglas: un número manda en cada pantalla, cuadrícula de 8, cuatro tamaños de letra (13, 16, 24 y el grande), fondo a pantalla completa (`src/ui/Scene.tsx`), vidrio en capas (`.glass` y `.block`) y luz según la hora (`src/lib/theme.ts`). Un solo acento: ámbar `#ffb562` en oscuro y `#a34a00` en claro. Letra Inter. Los colores son variables en `src/style.css`; no escribas colores sueltos. Las prendas van sobre `--tile` para que lo negro y lo blanco se distingan. Sin GPU, `data-lite` quita el desenfoque. Momentos con movimiento: telón, caída de la tela y balanceo del gancho. Usa las skills `gsap-*`. Textos en español de Colombia, de tú. Verifica con `node scripts/ui.mjs` y `node tests/e2e.mjs`.
