# Estado (29-dic-2026)

**Publicada:** https://juanpablosil2101.github.io/vestier/
**Código:** https://github.com/juanpablosil2101/vestier (cada push a `main` publica solo)
**Google Cloud:** proyecto `vestier-519203`, sin facturación. Drive API y Picker API activas. OAuth en producción con `drive.file`.
**Diseño:** sistema translúcido en bloques, el mismo de la app de New York. Tema oscuro y claro.

## Novedades de la tarde
- Una selfie arma a la persona de cuerpo entero y la pone en el espejo. Varias personas en el mismo armario.
- «Mejorar con IA»: la lámina se probó en Gemini Pro con un rostro ficticio y salió natural en menos de 40 segundos.
- Perchero 3D, órbita y ficha. Ver `docs/AUDITORIA.md`.

## Probado en el sitio publicado (Chrome en Windows, sin aceleración gráfica)
- Foto de cuerpo entero (persona ficticia): vestida en 6 segundos.
- Espejo en vivo con cámara simulada: la ropa sigue a la persona.
- Recorte con IA sobre fondo a cuadros: 28 segundos. Gemini nombró y clasificó la prenda.
- Tono de piel desde selfie.
- Estilista de Gemini con clave gratuita.
- Google Drive: subir, recuperar desde cero, borrar, reconectar e importar un archivo con el selector.
- «Con mi app de Gemini»: vistió ropa, calzado y gafas en cerca de un minuto (28-dic).

## Pruebas automáticas
- `npm test`: 17 unitarias.
- `node tests/e2e.mjs`: 87 comprobaciones con clics reales en cada pantalla, por tres equipos (escritorio, celular y tableta sin tarjeta gráfica):  261. Incluye la selfie si se pasan `SELFIE` y `MAPS`.
- `node tests/sync.mjs`: 24 comprobaciones de sincronización con un Drive simulado.

- `node tests/a11y.mjs`: accesibilidad de cada pantalla en ambos temas.

Para las tres últimas: `npx vite --port 5173` en otra ventana.

## Sin probar
- iPhone y Android reales, y la app instalada en pantalla de inicio.
- Cámara física en el espejo en vivo.
- Recorte con BiRefNet en un equipo con GPU.
- Gemini API generando la imagen: la clave gratuita no tiene saldo; se comprobó el mensaje.
- Una segunda cuenta de Google real.
- **Calidad de FLUX con el token de una persona**: el código llega al servicio y este acepta las imágenes, pero falta ver una foto generada; exige cuenta.
- Las instrucciones nuevas para la app de Gemini.

## Siguientes pasos sugeridos
1. Subir 15 a 30 prendas reales y anotar cuáles caen mal (agente `ajuste`).
2. Probar en el iPhone: instalar, conectar Drive, selfie y modo en vivo.
3. Activar los créditos de Google AI Pro si se quiere la foto real en un toque.

## Cierre del 29-dic
- Vestidos de tiras: el escote cae sobre el pecho y las tiras suben al hombro (`strap`, `bust` en `src/lib/fit.ts`).
- Personas en columna para no tapar la cabeza. Sin tarjeta gráfica se omiten las sombras del 3D.
- `tests/sync.mjs` espera a que termine cualquier sincronización en curso.

## Espejo real (29-dic, tarde)
- `src/lib/vestir.ts`: motor, instrucciones, rostro original y memoria de 40 fotos por cuenta. `src/ui/Real.tsx`: foto con inclinación y giro.
- El espejo rápido ahora ciñe la ropa al cuerpo (`snug` en `fit.ts`).
- Las fotos de cuerpo entero se encuadran solas alrededor de la persona.
