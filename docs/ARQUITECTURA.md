# Arquitectura

```mermaid
flowchart LR
  F[Foto de la prenda] --> R[recorte: fondo liso, BiRefNet u ORMBG] --> K[Silueta y puntos clave]
  P[Foto de la persona] --> M[MediaPipe: postura y máscara] --> B[Medidas del cuerpo]
  K --> W[Despiece y malla] ; B --> W --> G[Espejo WebGL + GSAP]
  S[Selfie] --> T[Tono: Lab, ITA, Monk] --> O[Combinaciones]
  K --> O --> G
  G --> X[Foto real: Gemini o FASHN]
  R <--> D[(Drive de cada persona)]
  P <--> D
```

## Cómo se acomoda una prenda
1. **Silueta.** Se leen las filas de la máscara alfa. Donde hay tres tramos (manga, torso, manga) queda la sisa; en pantalones, la fila donde dos piernas se unen es el tiro.
2. **Cuerpo.** MediaPipe Pose entrega 33 puntos. De ahí salen ancho de hombros, cadera, torso y estatura en píxeles.
3. **Despiece.** Torso, mangas y piernas son piezas separadas. El torso se deforma con mínimos cuadrados móviles; mangas y piernas son tiras que siguen hombro-codo-muñeca y cadera-rodilla-tobillo.
4. **Talla real.** Con estatura y ancho de la prenda en centímetros, la escala deja de ser automática y muestra la holgura.
5. **Capas.** Calzado, pantalón, arriba, capa; luego manos, cuello, rostro y pelo de la foto por encima; al final gafas y gorra.

## Datos en Drive
```
Vestier/
  Ropa/    una imagen por prenda; su ficha (categoría, colores…) en la descripción del archivo
  Fotos/   fotos de cuerpo entero con la postura calculada
  Looks/   combinaciones guardadas
  perfil.json
```
Gana la versión más reciente. Los borrados van a la papelera. Sin conexión, todo queda en IndexedDB, separado por cuenta, y sube al reconectar.

## Límites conocidos
- El espejo es una simulación 2D: no conoce la espalda ni el espesor. La foto real la hace la IA.
- `drive.file` no ve fotos que alguien arrastre directamente a la carpeta; se traen con «Traer de Drive».
- La sesión de Google dura una hora; después se reconecta con un toque.
