# Vestier

Probador virtual con tu propia ropa: https://juanpablosil2101.github.io/vestier/

Subes fotos de tu ropa, la app las recorta, las acomoda sobre tu foto según tu postura y arma combinaciones por ocasión, clima y tono de piel. Todo se guarda en la carpeta «Vestier» del Google Drive de cada persona. No hay servidor ni base de datos.

```bash
npm install
npm run dev      # http://localhost:5173/vestier/
npm test
npm run build
```

## Dónde está todo

| Ruta | Contenido |
|---|---|
| `docs/GUIA_DE_USO.md` | Cómo usarla, para compartir |
| `docs/PROMPT_MAESTRO.md` | Prompt para continuar o reconstruir el proyecto |
| `docs/ESTADO.md` | Qué está hecho, probado y pendiente |
| `docs/ARQUITECTURA.md` | Cómo funciona por dentro |
| `docs/DECISIONES.md` | Qué se eligió y por qué; licencias |
| `CLAUDE.md` | Reglas y mapa del código para agentes |
| `.claude/agents`, `.claude/skills` | Equipo de agentes y skills oficiales de GSAP |
| `src/`, `public/`, `tests/`, `scripts/`, `dev/` | Código, recursos, pruebas y utilidades |

En `Admin\Vestier` quedan la documentación y una copia completa del código, con agentes y skills, en `Vestier-codigo.zip`. Para trabajar ahí con el código vivo, ejecuta `scripts/traer-codigo.ps1` (sirve también para actualizar).
