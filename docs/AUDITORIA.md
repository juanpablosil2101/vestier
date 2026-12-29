# Auditoría (29-dic-2026)

## Referencias revisadas
| Fuente | Qué hace | Qué se llevó a Vestier |
|---|---|---|
| Reel DeWFLQbo1ZM (12 fotogramas) | Prendas flotando en órbita; al tocar una crece, las demás se apartan y entra su ficha con título gigante | Órbita del Armario y ficha de prenda |
| Reel DdjLsxnsbfW (16 fotogramas) | La persona queda fija y las prendas pasan a los lados | Espejo fijo con el perchero al lado y prenda que vuela al cuerpo |
| Reel DeHKMlrvrCI (16 fotogramas) | Vestuario 3D: prendas de perfil que giran de frente | Perchero 3D circular, con arrastre, teclado e inercia |
| gsap.com | Texto por letras, líneas de tiempo, inercia | SplitText en la ficha, entradas en profundidad, menú con indicador que se desliza |

## Errores encontrados y corregidos
1. La selfie de «Mi color» solo medía el tono: no se guardaba ni llegaba al espejo.
2. En «Mi foto», una selfie de cerca fallaba porque el detector de postura no ve un cuerpo; el error desaparecía a los 7 segundos.
3. Al volver a «Mi color», el recuadro podía quedar vacío porque se dibujaba antes de existir.
4. Una foto cambiada no volvía a subir a Drive, y el otro dispositivo conservaba una máscara vieja.
5. Los errores de foto ahora se quedan en pantalla hasta el siguiente intento.

## Mediciones
- Accesibilidad (axe, WCAG 2.1 AA): 14 vistas en dos temas, sin hallazgos.
- Código inicial: 171 KB comprimidos. Los modelos de visión se bajan solo al usarlos.
- De selfie a espejo: unos 4 segundos en un portátil sin tarjeta gráfica.

## Mejoras propuestas, por impacto
1. **Talla real:** pedir ancho de hombros o talla habitual y ajustar la silueta en centímetros. Hoy la contextura es una de cuatro opciones.
2. **Más siluetas base:** hay dos. Cuatro o seis cubrirían mejor estaturas y formas.
3. **Vista de espalda y tres cuartos** con Gemini, para girar a la persona.
4. **Enlace de look:** compartir un conjunto para que la otra persona opine.
5. **Historial de uso:** qué te pones y qué no, para depurar el armario.
