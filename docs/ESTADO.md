# Estado (29-dic-2026)

**Publicada:** https://juanpablosil2101.github.io/vestier/
**Código:** https://github.com/juanpablosil2101/vestier (cada push a `main` publica solo)
**Google Cloud:** proyecto `vestier-519203`, sin facturación. Drive API y Picker API activas. OAuth en producción con `drive.file`.

## Probado en el sitio publicado (Chrome en Windows, sin aceleración gráfica)
- Foto de cuerpo entero (persona ficticia): postura, máscara y ropa puesta.
- Dos prendas subidas y recortadas, una sobre fondo con textura.
- Tono de piel desde selfie.
- Conexión con Google, carpeta «Vestier», subida y recuperación desde cero.
- Selector de Drive: abre y navega carpetas. No se importó un archivo real.
- Estilista de Gemini con clave gratuita.
- Foto real gratis con FASHN: dos prendas en 38 segundos. Sin cuenta, el cupo alcanza para unas dos prendas al día.
- «Con mi app de Gemini»: lámina pegada en Gemini con el plan Pro; vistió ropa, calzado y gafas en cerca de un minuto.
- Reconexión de Google tras vencer la sesión.

## Probado aquí
- 15 pruebas unitarias (`npm test`).
- 21 comprobaciones de sincronización con un Drive simulado (`npx vite --port 5173` y `node tests/sync.mjs`).
- Vistas a 1366 y 390 px sin desbordes.
- Revisión independiente: 12 hallazgos, corregidos.

## Sin probar
- iPhone y Android reales, y la app instalada en pantalla de inicio.
- Espejo en vivo con cámara real.
- Recorte con BiRefNet en un equipo con GPU.
- Gemini API generando la imagen: la clave gratuita no tiene saldo; se comprobó el mensaje.
- Una segunda cuenta de Google real.
- Calzado y accesorios agregados sobre una foto de FASHN.

## Siguientes pasos sugeridos
1. Subir 15 a 30 prendas reales y anotar cuáles caen mal (agente `ajuste`).
2. Probar en el iPhone: instalar, conectar Drive, selfie y modo en vivo.
3. Activar los créditos de Google AI Pro si se quiere la foto real en un toque.
